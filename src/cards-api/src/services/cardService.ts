import { Prisma } from "@prisma/client";
import { getPrisma } from "../db/client";
import { AppError } from "../middleware/errorHandler";
import { Card } from "../models/card";
import { getStoredResponse, hashRequest, storeResponse } from "./idempotencyService";

function mapCard(card: {
  id: string;
  customerId: string;
  linkedAccountId: string;
  maskedPan: string;
  last4: string;
  cardNetwork: string;
  cardType: string;
  status: string;
  availableLimit: Prisma.Decimal | null;
  createdAt: Date;
  updatedAt: Date;
}): Card {
  return {
    id: card.id,
    customerId: card.customerId,
    linkedAccountId: card.linkedAccountId,
    maskedPan: card.maskedPan,
    last4: card.last4,
    cardNetwork: card.cardNetwork as Card["cardNetwork"],
    cardType: card.cardType as Card["cardType"],
    status: card.status as Card["status"],
    availableLimit: card.availableLimit === null ? null : Number(card.availableLimit),
    createdAt: card.createdAt.toISOString(),
    updatedAt: card.updatedAt.toISOString()
  };
}

export async function listCards(customerId?: string): Promise<Card[]> {
  const prisma = await getPrisma();
  const cards = await prisma.card.findMany({
    where: customerId ? { customerId } : undefined,
    orderBy: { createdAt: "desc" }
  });

  return cards.map(mapCard);
}

export async function getCard(cardId: string): Promise<Card> {
  const prisma = await getPrisma();
  const card = await prisma.card.findUnique({ where: { id: cardId } });
  if (!card) {
    throw new AppError("Card not found.", 404);
  }

  return mapCard(card);
}

export async function updateCardStatus(
  cardId: string,
  targetStatus: "BLOCKED" | "ACTIVE",
  reason: string | undefined,
  idempotencyKey?: string
): Promise<Card> {
  const prisma = await getPrisma();
  const payloadHash = hashRequest({ cardId, targetStatus, reason });
  const resourceType = targetStatus === "BLOCKED" ? "card-block" : "card-unblock";

  return prisma.$transaction(async (tx) => {
    const replay = await getStoredResponse<Card>(tx, resourceType, idempotencyKey, payloadHash);
    if (replay) {
      return replay;
    }

    const card = await tx.card.findUnique({ where: { id: cardId } });
    if (!card) {
      throw new AppError("Card not found.", 404);
    }

    if (targetStatus === "ACTIVE" && card.status === "EXPIRED") {
      throw new AppError("Expired cards cannot be unblocked.", 409);
    }

    const updated = await tx.card.update({
      where: { id: cardId },
      data: { status: targetStatus }
    });

    const response = mapCard(updated);
    await storeResponse(tx, resourceType, idempotencyKey, payloadHash, 200, response, cardId);
    return response;
  });
}

export async function getCardLimits(cardId: string): Promise<{ cardId: string; availableLimit: number | null; status: Card["status"] }> {
  const card = await getCard(cardId);
  return {
    cardId: card.id,
    availableLimit: card.availableLimit,
    status: card.status
  };
}
