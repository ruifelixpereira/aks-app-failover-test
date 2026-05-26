export type AccountStatus = "ACTIVE" | "BLOCKED" | "CLOSED";
export type AccountType = "CHECKING" | "SAVINGS" | "CURRENT";

export interface Account {
  id: string;
  customerId: string;
  iban: string;
  accountType: AccountType;
  currency: string;
  availableBalance: number;
  ledgerBalance: number;
  status: AccountStatus;
  createdAt: string;
  updatedAt: string;
}
