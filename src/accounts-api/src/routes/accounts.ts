import { Router } from "express";
import { z } from "zod";
import { getAccount, getBalance, listAccounts } from "../services/accountService";

const router = Router();

const listAccountsQuerySchema = z.object({
  customerId: z.string().uuid().optional()
});

const accountParamsSchema = z.object({
  accountId: z.string().uuid()
});

router.get("/", async (req, res) => {
  const query = listAccountsQuerySchema.parse(req.query);
  const accounts = await listAccounts(query.customerId);
  res.json({ data: accounts });
});

router.get("/:accountId", async (req, res) => {
  const { accountId } = accountParamsSchema.parse(req.params);
  const account = await getAccount(accountId);
  res.json(account);
});

router.get("/:accountId/balance", async (req, res) => {
  const { accountId } = accountParamsSchema.parse(req.params);
  const balance = await getBalance(accountId);
  res.json(balance);
});

export default router;
