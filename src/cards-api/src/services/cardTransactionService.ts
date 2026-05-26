import { Prisma } from "@prisma/client";
import { getPrisma } from "../db/client";
import { AppError } from "../middleware/errorHandler";
import { CardTransaction, PagedResponse } from "../models/cardTransaction";

export interface TransactionFilters {
  from?: Date;
  to?: Date;
  page: number;
  pageSize: number;
}

function mapCardTransaction(transaction: {
  id: string;
  cardId: string;
  linkedAccountId: string;
  merchantName: string;
  merchantCategory: string;
  amount: Prisma.Decimal;
  currency: string;
  direction: string;
  authorizationCode: string | null;
  status: string;
  bookedAt: Date;
  createdAt: Date;
}): CardTransaction {
  return {
    id: transaction.id,
    cardId: transaction.cardId,
    linkedAccountId: transaction.linkedAccountId,
    merchantName: transaction.merchantName,
    merchantCategory: transaction.merchantCategory,
    amount: Number(transaction.amount),
    currency: transaction.currency,
    direction: transaction.direction as CardTransaction["direction"],
    authorizationCode: transaction.authorizationCode,
    status: transaction.status as CardTransaction["status"],
    bookedAt: transaction.bookedAt.toISOString(),
    createdAt: transaction.createdAt.toISOString()
  };
}

export async function listCardTransactions(cardId: string, filters: TransactionFilters): Promise<PagedResponse<CardTransaction>> {
  const prisma = await getPrisma();
  const card = await prisma.card.findUnique({ where: { id: cardId } });
  if (!card) {
    throw new AppError("Card not found.", 404);
  }

  const where = {
    cardId,
    bookedAt: {
      gte: filters.from,
      lte: filters.to
    }
  };

  const [total, transactions] = await prisma.$transaction([
    prisma.cardTransaction.count({ where }),
    prisma.cardTransaction.findMany({
      where,
      orderBy: [{ bookedAt: "desc" }, { createdAt: "desc" }],
      skip: (filters.page - 1) * filters.pageSize,
      take: filters.pageSize
    })
  ]);

  return {
    data: transactions.map(mapCardTransaction),
    page: filters.page,
    pageSize: filters.pageSize,
    total
  };
}

export async function listAccountLinkedTransactions(accountId: string, filters: TransactionFilters): Promise<PagedResponse<CardTransaction>> {
  const prisma = await getPrisma();
  const where = {
    linkedAccountId: accountId,
    bookedAt: {
      gte: filters.from,
      lte: filters.to
    }
  };

  const [total, transactions] = await prisma.$transaction([
    prisma.cardTransaction.count({ where }),
    prisma.cardTransaction.findMany({
      where,
      orderBy: [{ bookedAt: "desc" }, { createdAt: "desc" }],
      skip: (filters.page - 1) * filters.pageSize,
      take: filters.pageSize
    })
  ]);

  return {
    data: transactions.map(mapCardTransaction),
    page: filters.page,
    pageSize: filters.pageSize,
    total
  };
}
