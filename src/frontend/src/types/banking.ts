export interface Pagination {
  page: number
  pageSize: number
  totalItems: number
  totalPages: number
}

export interface PaginatedResponse<T> {
  items: T[]
  pagination: Pagination
}

export interface AccountSummary {
  accountId: string
  iban: string
  accountType: string
  currency: string
  availableBalance: number
  ledgerBalance: number
  status: string
}

export interface AccountDetail extends AccountSummary {
  customerId?: string
  createdAt?: string
  updatedAt?: string
}

export interface BalanceResponse {
  availableBalance: number
  ledgerBalance: number
  currency: string
}

export interface AccountTransaction {
  transactionId: string
  transactionType: string
  amount: number
  currency: string
  description: string
  reference: string
  counterpartyAccountId?: string
  bookedAt: string
}

export interface CreateMovementPayload {
  amount: number
  direction: 'credit' | 'debit'
  description: string
  reference: string
}

export interface CreateTransferPayload {
  destinationAccountId: string
  amount: number
  currency: string
  reference: string
}

export interface TransferResult {
  status: string
  transferId?: string
  message?: string
}

export interface CardSummary {
  cardId: string
  linkedAccountId: string
  maskedPan: string
  last4: string
  cardNetwork: string
  cardType: string
  status: string
}

export interface CardDetail extends CardSummary {
  cardholderName?: string
  expiryMonth?: number
  expiryYear?: number
}

export interface CardTransaction {
  transactionId: string
  transactionType: string
  amount: number
  currency: string
  merchantName: string
  description: string
  reference: string
  bookedAt: string
  status: string
}

export interface CardActionPayload {
  reason: string
}

export interface CardLimits {
  currency: string
  dailySpendLimit: number
  dailyWithdrawalLimit: number
  monthlySpendLimit?: number
}

export interface StatementRequestPayload {
  accountId: string
  from: string
  to: string
  includeCards: boolean
  exportFormat: 'pdf' | 'csv'
}

export interface StatementStatus {
  statementId: string
  accountId?: string
  status: string
  exportFormat?: string
  createdAt?: string
  completedAt?: string
  downloadUrl?: string
  fileName?: string
}

export interface TransactionRow {
  id: string
  title: string
  subtitle?: string
  amount: number
  currency: string
  bookedAt: string
  badge?: string
}
