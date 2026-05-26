import { Readable } from "stream";
import { DefaultAzureCredential } from "@azure/identity";
import { BlobServiceClient, BlockBlobClient } from "@azure/storage-blob";
import { StatementJob as PrismaStatementJob } from "@prisma/client";
import { getConfig } from "../config";
import { getPrisma } from "../db/client";
import { AppError } from "../middleware/errorHandler";
import { Account } from "../models/account";
import { StatementJob } from "../models/statementJob";
import { Transaction } from "../models/transaction";
import { mapAccount, mapTransaction } from "./accountService";
import { getStoredResponse, hashRequest, storeResponse } from "./idempotencyService";

export interface StatementRequestInput {
  accountId: string;
  fromDate: Date;
  toDate: Date;
  includeCards: boolean;
  exportFormat: "PDF" | "CSV";
}

interface CardTransactionSummary {
  id: string;
  cardId: string;
  linkedAccountId: string;
  merchantName: string;
  merchantCategory: string;
  amount: number;
  currency: string;
  direction: string;
  authorizationCode: string | null;
  status: string;
  bookedAt: string;
  createdAt: string;
}

const contentTypes: Record<StatementRequestInput["exportFormat"], string> = {
  PDF: "application/pdf",
  CSV: "text/csv; charset=utf-8"
};

function mapStatementJob(job: PrismaStatementJob): StatementJob {
  return {
    id: job.id,
    accountId: job.accountId,
    fromDate: job.fromDate.toISOString(),
    toDate: job.toDate.toISOString(),
    includeCards: job.includeCards,
    exportFormat: job.exportFormat as StatementJob["exportFormat"],
    status: job.status as StatementJob["status"],
    blobUrl: job.blobUrl,
    createdAt: job.createdAt.toISOString(),
    completedAt: job.completedAt ? job.completedAt.toISOString() : null
  };
}

function escapePdfText(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

function buildSimplePdf(lines: string[]): Buffer {
  const content = ["BT", "/F1 10 Tf", "50 780 Td"];
  lines.slice(0, 60).forEach((line, index) => {
    if (index > 0) {
      content.push("0 -14 Td");
    }
    content.push(`(${escapePdfText(line)}) Tj`);
  });
  content.push("ET");

  const stream = content.join("\n");
  const objects = [
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj",
    "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj",
    "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >> endobj",
    "4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj",
    `5 0 obj << /Length ${Buffer.byteLength(stream, "utf8")} >> stream\n${stream}\nendstream endobj`
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  for (const object of objects) {
    offsets.push(Buffer.byteLength(pdf, "utf8"));
    pdf += `${object}\n`;
  }

  const xrefOffset = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) {
    pdf += `${offset.toString().padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  return Buffer.from(pdf, "utf8");
}

function csvEscape(value: string | number | null): string {
  if (value === null) {
    return "";
  }

  const stringValue = String(value);
  if (/[",\n]/.test(stringValue)) {
    return `"${stringValue.replace(/"/g, '""')}"`;
  }

  return stringValue;
}

function createStatementArtifact(
  account: Account,
  accountTransactions: Transaction[],
  cardTransactions: CardTransactionSummary[],
  job: StatementJob
): Buffer {
  if (job.exportFormat === "CSV") {
    const header = [
      "section",
      "id",
      "type",
      "amount",
      "currency",
      "description",
      "reference",
      "counterparty",
      "merchant",
      "bookedAt"
    ];

    const rows = [header.join(",")];
    for (const tx of accountTransactions) {
      rows.push(
        [
          "account",
          tx.id,
          tx.transactionType,
          tx.amount,
          tx.currency,
          tx.description,
          tx.reference,
          tx.counterpartyAccountId,
          null,
          tx.bookedAt
        ]
          .map(csvEscape)
          .join(",")
      );
    }

    for (const tx of cardTransactions) {
      rows.push(
        [
          "card",
          tx.id,
          tx.direction,
          tx.amount,
          tx.currency,
          tx.merchantCategory,
          tx.authorizationCode,
          tx.cardId,
          tx.merchantName,
          tx.bookedAt
        ]
          .map(csvEscape)
          .join(",")
      );
    }

    return Buffer.from(rows.join("\n"), "utf8");
  }

  const lines = [
    `Statement ${job.id}`,
    `Account ${account.iban} (${account.id})`,
    `From ${job.fromDate}`,
    `To ${job.toDate}`,
    `Available balance ${account.availableBalance.toFixed(2)} ${account.currency}`,
    "",
    "Account transactions:"
  ];

  if (accountTransactions.length === 0) {
    lines.push("- None");
  } else {
    for (const tx of accountTransactions) {
      lines.push(`- ${tx.bookedAt} ${tx.transactionType} ${tx.amount.toFixed(2)} ${tx.currency} ${tx.description}`);
    }
  }

  lines.push("");
  lines.push("Card transactions:");
  if (cardTransactions.length === 0) {
    lines.push("- None");
  } else {
    for (const tx of cardTransactions) {
      lines.push(`- ${tx.bookedAt} ${tx.merchantName} ${tx.amount.toFixed(2)} ${tx.currency} ${tx.status}`);
    }
  }

  return buildSimplePdf(lines);
}

async function createBlobClient(fileName: string): Promise<BlockBlobClient> {
  const config = await getConfig();
  let serviceClient: BlobServiceClient;

  if (config.storageConnectionString) {
    serviceClient = BlobServiceClient.fromConnectionString(config.storageConnectionString);
  } else if (config.storageAccountUrl) {
    serviceClient = new BlobServiceClient(config.storageAccountUrl, new DefaultAzureCredential());
  } else {
    throw new AppError("Blob Storage is not configured for statement generation.", 500);
  }

  const containerClient = serviceClient.getContainerClient(config.storageContainerName);
  await containerClient.createIfNotExists();
  return containerClient.getBlockBlobClient(fileName);
}

async function fetchCardTransactions(accountId: string, fromDate: Date, toDate: Date): Promise<CardTransactionSummary[]> {
  const config = await getConfig();
  const transactions: CardTransactionSummary[] = [];
  let page = 1;
  let total = 0;

  do {
    const url = new URL(`${config.cardsApiBaseUrl}/api/cards/account-links/${accountId}/transactions`);
    url.searchParams.set("from", fromDate.toISOString());
    url.searchParams.set("to", toDate.toISOString());
    url.searchParams.set("page", String(page));
    url.searchParams.set("pageSize", "100");

    const response = await fetch(url, {
      headers: {
        "x-correlation-id": `statement-worker-${accountId}-${page}`
      }
    });

    if (!response.ok) {
      throw new AppError(`Cards API returned ${response.status} while gathering statement data.`, 502);
    }

    const payload = (await response.json()) as { data: CardTransactionSummary[]; total: number };
    transactions.push(...payload.data);
    total = payload.total;
    page += 1;
  } while (transactions.length < total);

  return transactions;
}

export async function requestStatement(
  input: StatementRequestInput,
  idempotencyKey?: string
): Promise<StatementJob> {
  const prisma = await getPrisma();
  const payloadHash = hashRequest({
    accountId: input.accountId,
    fromDate: input.fromDate.toISOString(),
    toDate: input.toDate.toISOString(),
    includeCards: input.includeCards,
    exportFormat: input.exportFormat
  });

  return prisma.$transaction(async (tx) => {
    const replay = await getStoredResponse<StatementJob>(tx, "statement-request", idempotencyKey, payloadHash);
    if (replay) {
      return replay.body;
    }

    const account = await tx.account.findUnique({ where: { id: input.accountId } });
    if (!account) {
      throw new AppError("Account not found.", 404);
    }

    const job = await tx.statementJob.create({
      data: {
        accountId: input.accountId,
        fromDate: input.fromDate,
        toDate: input.toDate,
        includeCards: input.includeCards,
        exportFormat: input.exportFormat,
        status: "PENDING"
      }
    });

    const response = mapStatementJob(job);
    await storeResponse(tx, "statement-request", idempotencyKey, payloadHash, 202, response, job.id);
    return response;
  });
}

export async function getStatementJob(statementId: string): Promise<StatementJob> {
  const prisma = await getPrisma();
  const job = await prisma.statementJob.findUnique({ where: { id: statementId } });
  if (!job) {
    throw new AppError("Statement job not found.", 404);
  }

  return mapStatementJob(job);
}

export async function downloadStatement(
  statementId: string
): Promise<{ contentType: string; fileName: string; stream?: Readable; redirectUrl?: string }> {
  const job = await getStatementJob(statementId);
  if (job.status !== "COMPLETED" || !job.blobUrl) {
    throw new AppError("Statement is not ready for download.", 409);
  }

  const fileName = `${job.id.toLowerCase()}.${job.exportFormat.toLowerCase()}`;
  const config = await getConfig();
  if (!config.storageConnectionString && !config.storageAccountUrl) {
    return {
      contentType: contentTypes[job.exportFormat],
      fileName,
      redirectUrl: job.blobUrl
    };
  }

  const parsed = new URL(job.blobUrl);
  const pathParts = parsed.pathname.replace(/^\/+/, "").split("/");
  const containerName = pathParts.shift();
  const blobName = pathParts.join("/");

  if (!containerName || !blobName) {
    throw new AppError("Stored blob URL is invalid.", 500);
  }

  let serviceClient: BlobServiceClient;
  if (config.storageConnectionString) {
    serviceClient = BlobServiceClient.fromConnectionString(config.storageConnectionString);
  } else if (config.storageAccountUrl) {
    serviceClient = new BlobServiceClient(config.storageAccountUrl, new DefaultAzureCredential());
  } else {
    throw new AppError("Blob Storage is not configured.", 500);
  }

  const blobClient = serviceClient.getContainerClient(containerName).getBlobClient(blobName);
  const blobResponse = await blobClient.download();
  if (!blobResponse.readableStreamBody) {
    throw new AppError("Statement blob could not be downloaded.", 500);
  }

  return {
    contentType: contentTypes[job.exportFormat],
    fileName,
    stream: blobResponse.readableStreamBody as Readable
  };
}

export async function processPendingStatements(batchSize: number): Promise<number> {
  const prisma = await getPrisma();
  const jobs = await prisma.statementJob.findMany({
    where: { status: "PENDING" },
    orderBy: { createdAt: "asc" },
    take: batchSize
  });

  for (const job of jobs) {
    await processStatementJob(job.id);
  }

  return jobs.length;
}

export async function processStatementJob(statementId: string): Promise<StatementJob> {
  const prisma = await getPrisma();
  const claim = await prisma.statementJob.updateMany({
    where: { id: statementId, status: "PENDING" },
    data: { status: "PROCESSING" }
  });

  if (claim.count === 0) {
    return getStatementJob(statementId);
  }

  try {
    const job = await prisma.statementJob.findUnique({ where: { id: statementId } });
    if (!job) {
      throw new AppError("Statement job not found.", 404);
    }

    const accountRecord = await prisma.account.findUnique({ where: { id: job.accountId } });
    if (!accountRecord) {
      throw new AppError("Account not found for statement job.", 404);
    }

    const transactionRecords = await prisma.transaction.findMany({
      where: {
        accountId: job.accountId,
        bookedAt: {
          gte: job.fromDate,
          lte: job.toDate
        }
      },
      orderBy: [{ bookedAt: "asc" }, { createdAt: "asc" }]
    });

    const account = mapAccount(accountRecord);
    const accountTransactions = transactionRecords.map(mapTransaction);
    const cardTransactions = job.includeCards ? await fetchCardTransactions(job.accountId, job.fromDate, job.toDate) : [];

    const statementJob = mapStatementJob(job);
    const artifact = createStatementArtifact(account, accountTransactions, cardTransactions, statementJob);
    const extension = job.exportFormat.toLowerCase();
    const blobName = `statements/${job.accountId}/${job.id}.${extension}`;
    const blobClient = await createBlobClient(blobName);
    await blobClient.uploadData(artifact, {
      blobHTTPHeaders: {
        blobContentType: contentTypes[job.exportFormat as StatementRequestInput["exportFormat"]]
      }
    });

    const completed = await prisma.statementJob.update({
      where: { id: statementId },
      data: {
        status: "COMPLETED",
        blobUrl: blobClient.url,
        completedAt: new Date()
      }
    });

    return mapStatementJob(completed);
  } catch (error) {
    await prisma.statementJob.update({
      where: { id: statementId },
      data: { status: "FAILED" }
    });
    throw error;
  }
}
