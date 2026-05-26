import { Router } from "express";
import { z } from "zod";
import { getCard, getCardLimits, listCards, updateCardStatus } from "../services/cardService";

const router = Router();

const cardParamsSchema = z.object({
  cardId: z.string().uuid()
});

const cardListQuerySchema = z.object({
  customerId: z.string().uuid().optional()
});

const actionBodySchema = z.object({
  reason: z.string().min(3).max(160).optional()
});

router.get("/", async (req, res) => {
  const query = cardListQuerySchema.parse(req.query);
  const cards = await listCards(query.customerId);
  res.json({ data: cards });
});

router.get("/:cardId", async (req, res) => {
  const { cardId } = cardParamsSchema.parse(req.params);
  const card = await getCard(cardId);
  res.json(card);
});

router.post("/:cardId/block", async (req, res) => {
  const { cardId } = cardParamsSchema.parse(req.params);
  const body = actionBodySchema.parse(req.body);
  const card = await updateCardStatus(cardId, "BLOCKED", body.reason, req.header("idempotency-key") ?? undefined);
  res.json(card);
});

router.post("/:cardId/unblock", async (req, res) => {
  const { cardId } = cardParamsSchema.parse(req.params);
  const body = actionBodySchema.parse(req.body);
  const card = await updateCardStatus(cardId, "ACTIVE", body.reason, req.header("idempotency-key") ?? undefined);
  res.json(card);
});

router.get("/:cardId/limits", async (req, res) => {
  const { cardId } = cardParamsSchema.parse(req.params);
  const limits = await getCardLimits(cardId);
  res.json(limits);
});

export default router;
