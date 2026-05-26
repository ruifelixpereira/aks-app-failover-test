import { apiClient, createIdempotencyHeaders, normalizePaginatedResponse } from '@/api/http'
import { readNumber, readString, type UnknownRecord } from '@/api/mapper'
import type {
  CardActionPayload,
  CardDetail,
  CardLimits,
  CardSummary,
  CardTransaction,
  PaginatedResponse,
} from '@/types/banking'

const mapCard = (raw: UnknownRecord): CardSummary => ({
  cardId: readString(raw, ['cardId', 'id', 'card_id']),
  linkedAccountId: readString(raw, ['linkedAccountId', 'accountId', 'linked_account_id']),
  maskedPan: readString(raw, ['maskedPan', 'masked_pan'], '•••• •••• •••• 0000'),
  last4: readString(raw, ['last4'], '0000'),
  cardNetwork: readString(raw, ['cardNetwork', 'network', 'card_network'], 'Visa'),
  cardType: readString(raw, ['cardType', 'type', 'card_type'], 'debit'),
  status: readString(raw, ['status'], 'active'),
})

const mapCardDetail = (raw: UnknownRecord): CardDetail => ({
  ...mapCard(raw),
  cardholderName: readString(raw, ['cardholderName', 'cardholder_name']) || undefined,
  expiryMonth: readNumber(raw, ['expiryMonth', 'expiry_month']) || undefined,
  expiryYear: readNumber(raw, ['expiryYear', 'expiry_year']) || undefined,
})

const mapTransaction = (raw: UnknownRecord): CardTransaction => ({
  transactionId: readString(raw, ['transactionId', 'id', 'transaction_id']),
  transactionType: readString(raw, ['transactionType', 'type', 'transaction_type'], 'purchase'),
  amount: readNumber(raw, ['amount']),
  currency: readString(raw, ['currency'], 'EUR'),
  merchantName: readString(raw, ['merchantName', 'merchant_name'], 'Merchant'),
  description: readString(raw, ['description'], 'Card transaction'),
  reference: readString(raw, ['reference']),
  bookedAt: readString(raw, ['bookedAt', 'createdAt', 'booked_at', 'created_at'], new Date().toISOString()),
  status: readString(raw, ['status'], 'booked'),
})

export const getCards = async () => {
  const { data } = await apiClient.get('/cards')
  return normalizePaginatedResponse<UnknownRecord>(data, 1, 20).items.map(mapCard)
}

export const getCard = async (cardId: string) => {
  const { data } = await apiClient.get(`/cards/${cardId}`)
  return mapCardDetail(data as UnknownRecord)
}

export const getCardTransactions = async (
  cardId: string,
  params: { from?: string; to?: string; page?: number; pageSize?: number } = {},
): Promise<PaginatedResponse<CardTransaction>> => {
  const { page = 1, pageSize = 10, from, to } = params
  const { data } = await apiClient.get(`/cards/${cardId}/transactions`, {
    params: {
      page,
      pageSize,
      ...(from ? { from } : {}),
      ...(to ? { to } : {}),
    },
  })

  const normalized = normalizePaginatedResponse<UnknownRecord>(data, page, pageSize)
  return {
    items: normalized.items.map(mapTransaction),
    pagination: normalized.pagination,
  }
}

export const blockCard = async (cardId: string, payload: CardActionPayload) => {
  const { data } = await apiClient.post(`/cards/${cardId}/block`, payload, {
    headers: createIdempotencyHeaders(),
  })
  return mapCardDetail((data ?? {}) as UnknownRecord)
}

export const unblockCard = async (cardId: string, payload: CardActionPayload) => {
  const { data } = await apiClient.post(`/cards/${cardId}/unblock`, payload, {
    headers: createIdempotencyHeaders(),
  })
  return mapCardDetail((data ?? {}) as UnknownRecord)
}

export const getCardLimits = async (cardId: string): Promise<CardLimits> => {
  const { data } = await apiClient.get(`/cards/${cardId}/limits`)
  const raw = (data ?? {}) as UnknownRecord

  return {
    currency: readString(raw, ['currency'], 'EUR'),
    dailySpendLimit: readNumber(raw, ['dailySpendLimit', 'spendLimit', 'daily_spend_limit']),
    dailyWithdrawalLimit: readNumber(raw, ['dailyWithdrawalLimit', 'withdrawalLimit', 'daily_withdrawal_limit']),
    monthlySpendLimit: readNumber(raw, ['monthlySpendLimit', 'monthly_spend_limit']) || undefined,
  }
}
