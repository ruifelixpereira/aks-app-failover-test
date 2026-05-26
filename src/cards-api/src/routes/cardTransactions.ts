import { Router } from "express";
import { z } from "zod";
import { listAccountLinkedTransactions, listCardTransactions } from "../services/cardTransactionService";

const router = Router();

const cardParamsSchema = z.object({
  cardId: z.string().uuid()
});

const accountParamsSchema = z.object({
  accountId: z.string().uuid()
});

const transactionsQuerySchema = z.object({
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(200).default(25)
});

router.get("/account-links/:accountId/transactions", async (req, res) => {
  const { accountId } = accountParamsSchema.parse(req.params);
  const query = transactionsQuerySchema.parse(req.query);
  const transactions = await listAccountLinkedTransactions(accountId, {
    from: query.from ? new Date(query.from) : undefined,
    to: query.to ? new Date(query.to) : undefined,
    page: query.page,
    pageSize: query.pageSize
  });

  res.json(transactions);
});

router.get("/:cardId/transactions", async (req, res) => {
  const { cardId } = cardParamsSchema.parse(req.params);
  const query = transactionsQuerySchema.parse(req.query);
  const transactions = await listCardTransactions(cardId, {
    from: query.from ? new Date(query.from) : undefined,
    to: query.to ? new Date(query.to) : undefined,
    page: query.page,
    pageSize: query.pageSize
  });

  res.json(transactions);
});

export default router;
