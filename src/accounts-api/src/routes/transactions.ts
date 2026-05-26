import { Router } from "express";
import { z } from "zod";
import { listTransactions, registerMovement } from "../services/accountService";
import { transferMoney } from "../services/transferService";

const router = Router();

const accountParamsSchema = z.object({
  accountId: z.string().uuid()
});

const transactionsQuerySchema = z.object({
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(200).default(25)
});

const movementBodySchema = z.object({
  amount: z.number().positive(),
  currency: z.string().length(3),
  direction: z.enum(["credit", "debit"]),
  description: z.string().min(3).max(140),
  reference: z.string().min(1).max(80).optional()
});

const transferBodySchema = z.object({
  destinationAccountId: z.string().uuid(),
  amount: z.number().positive(),
  currency: z.string().length(3),
  reference: z.string().min(1).max(80).optional(),
  description: z.string().min(3).max(140).optional()
});

router.get("/:accountId/transactions", async (req, res) => {
  const { accountId } = accountParamsSchema.parse(req.params);
  const query = transactionsQuerySchema.parse(req.query);
  const transactions = await listTransactions(accountId, {
    from: query.from ? new Date(query.from) : undefined,
    to: query.to ? new Date(query.to) : undefined,
    page: query.page,
    pageSize: query.pageSize
  });

  res.json(transactions);
});

router.post("/:accountId/movements", async (req, res) => {
  const { accountId } = accountParamsSchema.parse(req.params);
  const body = movementBodySchema.parse(req.body);
  const result = await registerMovement(accountId, {
    ...body,
    currency: body.currency.toUpperCase()
  }, req.header("idempotency-key") ?? undefined);

  res.status(201).json(result);
});

router.post("/:accountId/transfers", async (req, res) => {
  const { accountId } = accountParamsSchema.parse(req.params);
  const body = transferBodySchema.parse(req.body);
  const result = await transferMoney(accountId, {
    ...body,
    currency: body.currency.toUpperCase()
  }, req.header("idempotency-key") ?? undefined);

  res.status(201).json(result);
});

export default router;
