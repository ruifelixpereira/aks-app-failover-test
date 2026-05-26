import { randomUUID } from "crypto";
import { getPrisma } from "../db/client";
import { AppError } from "../middleware/errorHandler";
import { Account } from "../models/account";
import { Transaction } from "../models/transaction";
import { mapAccount, mapTransaction } from "./accountService";
import { getStoredResponse, hashRequest, storeResponse } from "./idempotencyService";

export interface TransferInput {
  destinationAccountId: string;
  amount: number;
  currency: string;
  reference?: string;
  description?: string;
}

export interface TransferResult {
  transferId: string;
  sourceAccount: Account;
  destinationAccount: Account;
  sourceTransaction: Transaction;
  destinationTransaction: Transaction;
}

export async function transferMoney(
  sourceAccountId: string,
  input: TransferInput,
  idempotencyKey?: string
): Promise<TransferResult> {
  if (sourceAccountId === input.destinationAccountId) {
    throw new AppError("Source and destination accounts must be different.", 400);
  }

  const prisma = await getPrisma();
  const payloadHash = hashRequest({ sourceAccountId, ...input });

  return prisma.$transaction(async (tx) => {
    const replay = await getStoredResponse<TransferResult>(tx, "account-transfer", idempotencyKey, payloadHash);
    if (replay) {
      return replay.body;
    }

    const [source, destination] = await Promise.all([
      tx.account.findUnique({ where: { id: sourceAccountId } }),
      tx.account.findUnique({ where: { id: input.destinationAccountId } })
    ]);

    if (!source || !destination) {
      throw new AppError("Both source and destination accounts must exist.", 404);
    }

    if (source.status !== "ACTIVE" || destination.status !== "ACTIVE") {
      throw new AppError("Transfers require active source and destination accounts.", 409);
    }

    const currency = input.currency.toUpperCase();
    if (source.currency !== currency || destination.currency !== currency) {
      throw new AppError("Transfer currency must match both accounts.", 400);
    }

    const sourceNextBalance = Number(source.availableBalance) - input.amount;
    if (sourceNextBalance < 0) {
      throw new AppError("Insufficient funds for transfer.", 409);
    }

    const transferId = randomUUID();
    const reference = input.reference ?? `transfer-${transferId}`;

    const updatedSource = await tx.account.update({
      where: { id: sourceAccountId },
      data: {
        availableBalance: Number(source.availableBalance) - input.amount,
        ledgerBalance: Number(source.ledgerBalance) - input.amount
      }
    });

    const updatedDestination = await tx.account.update({
      where: { id: input.destinationAccountId },
      data: {
        availableBalance: Number(destination.availableBalance) + input.amount,
        ledgerBalance: Number(destination.ledgerBalance) + input.amount
      }
    });

    const sourceTransaction = await tx.transaction.create({
      data: {
        accountId: sourceAccountId,
        transactionType: "TRANSFER_OUT",
        amount: input.amount,
        currency,
        description: input.description ?? `Transfer to ${destination.iban}`,
        reference,
        counterpartyAccountId: input.destinationAccountId,
        bookedAt: new Date()
      }
    });

    const destinationTransaction = await tx.transaction.create({
      data: {
        accountId: input.destinationAccountId,
        transactionType: "TRANSFER_IN",
        amount: input.amount,
        currency,
        description: input.description ?? `Transfer from ${source.iban}`,
        reference,
        counterpartyAccountId: sourceAccountId,
        bookedAt: new Date()
      }
    });

    const response: TransferResult = {
      transferId,
      sourceAccount: mapAccount(updatedSource),
      destinationAccount: mapAccount(updatedDestination),
      sourceTransaction: mapTransaction(sourceTransaction),
      destinationTransaction: mapTransaction(destinationTransaction)
    };

    await storeResponse(tx, "account-transfer", idempotencyKey, payloadHash, 201, response, transferId);
    return response;
  });
}
