export type CardStatus = "ACTIVE" | "BLOCKED" | "EXPIRED";
export type CardNetwork = "VISA" | "MASTERCARD" | "AMEX" | "OTHER";
export type CardType = "DEBIT" | "CREDIT";

export interface Card {
  id: string;
  customerId: string;
  linkedAccountId: string;
  maskedPan: string;
  last4: string;
  cardNetwork: CardNetwork;
  cardType: CardType;
  status: CardStatus;
  availableLimit: number | null;
  createdAt: string;
  updatedAt: string;
}
