import { createHash } from "crypto";
import { Prisma } from "@prisma/client";
import { AppError } from "../middleware/errorHandler";

export interface IdempotentReplay<T> {
  responseCode: number;
  body: T;
}

export function hashRequest(payload: unknown): string {
  return createHash("sha256").update(JSON.stringify(payload)).digest("hex");
}

export async function getStoredResponse<T>(
  tx: Prisma.TransactionClient,
  resourceType: string,
  idempotencyKey: string | undefined,
  requestHash: string
): Promise<IdempotentReplay<T> | null> {
  if (!idempotencyKey) {
    return null;
  }

  const record = await tx.idempotencyRecord.findUnique({
    where: {
      key_resourceType: {
        key: idempotencyKey,
        resourceType
      }
    }
  });

  if (!record) {
    return null;
  }

  if (record.requestHash !== requestHash) {
    throw new AppError("Idempotency key reuse detected with a different payload.", 409);
  }

  return {
    responseCode: record.responseCode,
    body: JSON.parse(record.responseBody) as T
  };
}

export async function storeResponse(
  tx: Prisma.TransactionClient,
  resourceType: string,
  idempotencyKey: string | undefined,
  requestHash: string,
  responseCode: number,
  body: unknown,
  resourceId?: string
): Promise<void> {
  if (!idempotencyKey) {
    return;
  }

  await tx.idempotencyRecord.create({
    data: {
      key: idempotencyKey,
      resourceType,
      requestHash,
      resourceId,
      responseCode,
      responseBody: JSON.stringify(body)
    }
  });
}
