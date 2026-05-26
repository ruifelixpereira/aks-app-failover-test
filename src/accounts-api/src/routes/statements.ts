import { Router } from "express";
import { z } from "zod";
import { downloadStatement, getStatementJob, requestStatement } from "../services/statementService";

const router = Router();

const statementBodySchema = z.object({
  accountId: z.string().uuid(),
  fromDate: z.string().datetime(),
  toDate: z.string().datetime(),
  includeCards: z.boolean().default(false),
  exportFormat: z.enum(["PDF", "CSV"]).default("PDF")
}).refine((value) => new Date(value.fromDate) <= new Date(value.toDate), {
  message: "fromDate must be before toDate",
  path: ["fromDate"]
});

const statementParamsSchema = z.object({
  statementId: z.string().uuid()
});

router.post("/", async (req, res) => {
  const body = statementBodySchema.parse(req.body);
  const statement = await requestStatement({
    accountId: body.accountId,
    fromDate: new Date(body.fromDate),
    toDate: new Date(body.toDate),
    includeCards: body.includeCards,
    exportFormat: body.exportFormat
  }, req.header("idempotency-key") ?? undefined);

  res.status(202).json(statement);
});

router.get("/:statementId", async (req, res) => {
  const { statementId } = statementParamsSchema.parse(req.params);
  const statement = await getStatementJob(statementId);
  res.json(statement);
});

router.get("/:statementId/download", async (req, res) => {
  const { statementId } = statementParamsSchema.parse(req.params);
  const download = await downloadStatement(statementId);

  if (download.redirectUrl) {
    res.redirect(download.redirectUrl);
    return;
  }

  res.setHeader("Content-Type", download.contentType);
  res.setHeader("Content-Disposition", `attachment; filename="${download.fileName}"`);
  download.stream?.pipe(res);
});

export default router;
