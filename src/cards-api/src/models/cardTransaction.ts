export type CardTransactionDirection = "DEBIT" | "REFUND";
export type CardTransactionStatus = "PENDING" | "BOOKED" | "REVERSED";

export interface CardTransaction {
  id: string;
  cardId: string;
  linkedAccountId: string;
  merchantName: string;
  merchantCategory: string;
  amount: number;
  currency: string;
  direction: CardTransactionDirection;
  authorizationCode: string | null;
  status: CardTransactionStatus;
  bookedAt: string;
  createdAt: string;
}

export interface PagedResponse<T> {
  data: T[];
  page: number;
  pageSize: number;
  total: number;
}
