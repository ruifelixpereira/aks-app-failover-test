import { Prisma } from "@prisma/client";
import { getPrisma } from "../db/client";
import { AppError } from "../middleware/errorHandler";
import { Account } from "../models/account";
import { PagedResponse, Transaction } from "../models/transaction";
import { getStoredResponse, hashRequest, storeResponse } from "./idempotencyService";

export interface TransactionFilters {
  from?: Date;
  to?: Date;
  page: number;
  pageSize: number;
}

export interface RegisterMovementInput {
  amount: number;
  currency: string;
  direction: "credit" | "debit";
  description: string;
  reference?: string;
}

type AccountRecord = {
  id: string;
  customerId: string;
  iban: string;
  accountType: string;
  currency: string;
  availableBalance: Prisma.Decimal;
  ledgerBalance: Prisma.Decimal;
  status: string;
  createdAt: Date;
  updatedAt: Date;
};

type TransactionRecord = {
  id: string;
  accountId: string;
  transactionType: string;
  amount: Prisma.Decimal;
  currency: string;
  description: string;
  reference: string | null;
  counterpartyAccountId: string | null;
  bookedAt: Date;
  createdAt: Date;
};

export function mapAccount(account: AccountRecord): Account {
  return {
    id: account.id,
    customerId: account.customerId,
    iban: account.iban,
    accountType: account.accountType as Account["accountType"],
    currency: account.currency,
    availableBalance: Number(account.availableBalance),
    ledgerBalance: Number(account.ledgerBalance),
    status: account.status as Account["status"],
    createdAt: account.createdAt.toISOString(),
    updatedAt: account.updatedAt.toISOString()
  };
}

export function mapTransaction(transaction: TransactionRecord): Transaction {
  return {
    id: transaction.id,
    accountId: transaction.accountId,
    transactionType: transaction.transactionType as Transaction["transactionType"],
    amount: Number(transaction.amount),
    currency: transaction.currency,
    description: transaction.description,
    reference: transaction.reference,
    counterpartyAccountId: transaction.counterpartyAccountId,
    bookedAt: transaction.bookedAt.toISOString(),
    createdAt: transaction.createdAt.toISOString()
  };
}

export async function listAccounts(customerId?: string): Promise<Account[]> {
  const prisma = await getPrisma();
  const accounts = await prisma.account.findMany({
    where: customerId ? { customerId } : undefined,
    orderBy: { createdAt: "desc" }
  });

  return accounts.map(mapAccount);
}

export async function getAccount(accountId: string): Promise<Account> {
  const prisma = await getPrisma();
  const account = await prisma.account.findUnique({ where: { id: accountId } });

  if (!account) {
    throw new AppError("Account not found.", 404);
  }

  return mapAccount(account);
}

export async function getBalance(accountId: string): Promise<Pick<Account, "id" | "currency" | "availableBalance" | "ledgerBalance" | "status">> {
  const account = await getAccount(accountId);
  return {
    id: account.id,
    currency: account.currency,
    availableBalance: account.availableBalance,
    ledgerBalance: account.ledgerBalance,
    status: account.status
  };
}

export async function listTransactions(accountId: string, filters: TransactionFilters): Promise<PagedResponse<Transaction>> {
  const prisma = await getPrisma();
  await getAccount(accountId);

  const bookedAtFilter = {
    ...(filters.from ? { gte: filters.from } : {}),
    ...(filters.to ? { lte: filters.to } : {})
  };

  const where = {
    accountId,
    ...(Object.keys(bookedAtFilter).length > 0 ? { bookedAt: bookedAtFilter } : {})
  };

  const [total, transactions] = await prisma.$transaction([
    prisma.transaction.count({ where }),
    prisma.transaction.findMany({
      where,
      orderBy: [{ bookedAt: "desc" }, { createdAt: "desc" }],
      skip: (filters.page - 1) * filters.pageSize,
      take: filters.pageSize
    })
  ]);

  return {
    data: transactions.map(mapTransaction),
    page: filters.page,
    pageSize: filters.pageSize,
    total
  };
}

export async function registerMovement(
  accountId: string,
  input: RegisterMovementInput,
  idempotencyKey?: string
): Promise<{ account: Account; transaction: Transaction }> {
  const prisma = await getPrisma();
  const payloadHash = hashRequest({ accountId, ...input });

  return prisma.$transaction(async (tx) => {
    const replay = await getStoredResponse<{ account: Account; transaction: Transaction }>(
      tx,
      "account-movement",
      idempotencyKey,
      payloadHash
    );

    if (replay) {
      return replay.body;
    }

    const account = await tx.account.findUnique({ where: { id: accountId } });
    if (!account) {
      throw new AppError("Account not found.", 404);
    }

    if (account.status !== "ACTIVE") {
      throw new AppError("Only active accounts can accept movements.", 409);
    }

    if (account.currency !== input.currency.toUpperCase()) {
      throw new AppError("Movement currency does not match account currency.", 400);
    }

    const signedAmount = input.direction === "credit" ? input.amount : -input.amount;
    const nextAvailable = Number(account.availableBalance) + signedAmount;
    const nextLedger = Number(account.ledgerBalance) + signedAmount;

    if (nextAvailable < 0 || nextLedger < 0) {
      throw new AppError("Insufficient funds for debit movement.", 409);
    }

    const updatedAccount = await tx.account.update({
      where: { id: accountId },
      data: {
        availableBalance: nextAvailable,
        ledgerBalance: nextLedger
      }
    });

    const transaction = await tx.transaction.create({
      data: {
        accountId,
        transactionType: input.direction === "credit" ? "CREDIT" : "DEBIT",
        amount: input.amount,
        currency: input.currency.toUpperCase(),
        description: input.description,
        reference: input.reference,
        bookedAt: new Date()
      }
    });

    const response = {
      account: mapAccount(updatedAccount),
      transaction: mapTransaction(transaction)
    };

    await storeResponse(tx, "account-movement", idempotencyKey, payloadHash, 201, response, transaction.id);
    return response;
  });
}
