import { apiClient, createIdempotencyHeaders, normalizePaginatedResponse } from '@/api/http'
import { readNumber, readString, type UnknownRecord } from '@/api/mapper'
import type {
  AccountDetail,
  AccountSummary,
  AccountTransaction,
  BalanceResponse,
  CreateMovementPayload,
  CreateTransferPayload,
  PaginatedResponse,
  TransferResult,
} from '@/types/banking'

const mapAccount = (raw: UnknownRecord): AccountSummary => ({
  accountId: readString(raw, ['accountId', 'id', 'account_id']),
  iban: readString(raw, ['iban']),
  accountType: readString(raw, ['accountType', 'type', 'account_type'], 'checking'),
  currency: readString(raw, ['currency'], 'EUR'),
  availableBalance: readNumber(raw, ['availableBalance', 'balance', 'available_balance']),
  ledgerBalance: readNumber(raw, ['ledgerBalance', 'ledger_balance', 'balance']),
  status: readString(raw, ['status'], 'active'),
})

const mapAccountDetail = (raw: UnknownRecord): AccountDetail => ({
  ...mapAccount(raw),
  customerId: readString(raw, ['customerId', 'customer_id']) || undefined,
  createdAt: readString(raw, ['createdAt', 'created_at']) || undefined,
  updatedAt: readString(raw, ['updatedAt', 'updated_at']) || undefined,
})

const mapTransaction = (raw: UnknownRecord): AccountTransaction => ({
  transactionId: readString(raw, ['transactionId', 'id', 'transaction_id']),
  transactionType: readString(raw, ['transactionType', 'type', 'transaction_type'], 'movement'),
  amount: readNumber(raw, ['amount']),
  currency: readString(raw, ['currency'], 'EUR'),
  description: readString(raw, ['description'], 'Movement'),
  reference: readString(raw, ['reference']),
  counterpartyAccountId: readString(raw, ['counterpartyAccountId', 'counterparty_account_id']) || undefined,
  bookedAt: readString(raw, ['bookedAt', 'createdAt', 'booked_at', 'created_at'], new Date().toISOString()),
})

export const getAccounts = async () => {
  const { data } = await apiClient.get('/accounts')
  return normalizePaginatedResponse<UnknownRecord>(data, 1, 20).items.map(mapAccount)
}

export const getAccount = async (accountId: string) => {
  const { data } = await apiClient.get(`/accounts/${accountId}`)
  return mapAccountDetail(data as UnknownRecord)
}

export const getTransactions = async (
  accountId: string,
  params: { from?: string; to?: string; page?: number; pageSize?: number } = {},
): Promise<PaginatedResponse<AccountTransaction>> => {
  const { page = 1, pageSize = 10, from, to } = params
  const { data } = await apiClient.get(`/accounts/${accountId}/transactions`, {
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

export const getBalance = async (accountId: string): Promise<BalanceResponse> => {
  const { data } = await apiClient.get(`/accounts/${accountId}/balance`)
  const raw = data as UnknownRecord

  return {
    availableBalance: readNumber(raw, ['availableBalance', 'balance', 'available_balance']),
    ledgerBalance: readNumber(raw, ['ledgerBalance', 'ledger_balance', 'balance']),
    currency: readString(raw, ['currency'], 'EUR'),
  }
}

export const createMovement = async (accountId: string, payload: CreateMovementPayload) => {
  const { data } = await apiClient.post(`/accounts/${accountId}/movements`, payload, {
    headers: createIdempotencyHeaders(),
  })
  return data
}

export const createTransfer = async (
  accountId: string,
  payload: CreateTransferPayload,
): Promise<TransferResult> => {
  const { data } = await apiClient.post(`/accounts/${accountId}/transfers`, payload, {
    headers: createIdempotencyHeaders(),
  })
  const raw = (data ?? {}) as UnknownRecord

  return {
    status: readString(raw, ['status'], 'accepted'),
    transferId: readString(raw, ['transferId', 'id', 'transfer_id']) || undefined,
    message: readString(raw, ['message']) || undefined,
  }
}
