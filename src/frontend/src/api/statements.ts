import { apiClient, createIdempotencyHeaders } from '@/api/http'
import { readString, type UnknownRecord } from '@/api/mapper'
import type { StatementRequestPayload, StatementStatus } from '@/types/banking'

const mapStatementStatus = (raw: UnknownRecord): StatementStatus => ({
  statementId: readString(raw, ['statementId', 'id', 'statement_id']),
  accountId: readString(raw, ['accountId', 'account_id']) || undefined,
  status: readString(raw, ['status'], 'pending'),
  exportFormat: readString(raw, ['exportFormat', 'export_format']) || undefined,
  createdAt: readString(raw, ['createdAt', 'created_at']) || undefined,
  completedAt: readString(raw, ['completedAt', 'completed_at']) || undefined,
  downloadUrl: readString(raw, ['downloadUrl', 'url', 'download_url']) || undefined,
  fileName: readString(raw, ['fileName', 'file_name']) || undefined,
})

export const requestStatement = async (payload: StatementRequestPayload) => {
  const { data } = await apiClient.post('/statements', payload, {
    headers: createIdempotencyHeaders(),
  })
  return mapStatementStatus((data ?? {}) as UnknownRecord)
}

export const getStatementStatus = async (statementId: string) => {
  const { data } = await apiClient.get(`/statements/${statementId}`)
  return mapStatementStatus((data ?? {}) as UnknownRecord)
}

export const downloadStatement = async (statementId: string) => {
  const { data } = await apiClient.get(`/statements/${statementId}/download`)
  const raw = (data ?? {}) as UnknownRecord
  return readString(raw, ['downloadUrl', 'url', 'href'])
}
