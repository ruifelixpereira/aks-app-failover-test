export type TransactionType = "CREDIT" | "DEBIT" | "TRANSFER_IN" | "TRANSFER_OUT";

export interface Transaction {
  id: string;
  accountId: string;
  transactionType: TransactionType;
  amount: number;
  currency: string;
  description: string;
  reference: string | null;
  counterpartyAccountId: string | null;
  bookedAt: string;
  createdAt: string;
}

export interface PagedResponse<T> {
  data: T[];
  page: number;
  pageSize: number;
  total: number;
}
