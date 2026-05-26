export type StatementStatus = "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED";
export type StatementExportFormat = "PDF" | "CSV";

export interface StatementJob {
  id: string;
  accountId: string;
  fromDate: string;
  toDate: string;
  includeCards: boolean;
  exportFormat: StatementExportFormat;
  status: StatementStatus;
  blobUrl: string | null;
  createdAt: string;
  completedAt: string | null;
}
