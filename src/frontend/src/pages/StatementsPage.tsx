import { useEffect, useMemo, useState } from 'react'
import { getAccounts } from '@/api/accounts'
import { downloadStatement, getStatementStatus, requestStatement } from '@/api/statements'
import StatementRequestForm from '@/components/StatementRequestForm'
import type { AccountSummary, StatementStatus } from '@/types/banking'
import { formatDateTime } from '@/utils/format'
import {
  loadTrackedStatements,
  saveTrackedStatements,
  type TrackedStatement,
} from '@/utils/statementsStorage'

interface StatementListItem extends StatementStatus {
  requestedAt?: string
}

export const StatementsPage = () => {
  const [accounts, setAccounts] = useState<AccountSummary[]>([])
  const [statements, setStatements] = useState<StatementListItem[]>([])
  const [submitting, setSubmitting] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const syncStatuses = async (tracked: TrackedStatement[]) => {
    const results = await Promise.all(
      tracked.map(async (item) => {
        const status = await getStatementStatus(item.statementId)
        return {
          ...status,
          requestedAt: item.requestedAt,
        }
      }),
    )
    setStatements(results)
  }

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true)
        const accountsResult = await getAccounts()
        setAccounts(accountsResult)
        const tracked = loadTrackedStatements()
        if (tracked.length > 0) {
          await syncStatuses(tracked)
        }
        setError('')
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : 'Unable to load statements.')
      } finally {
        setLoading(false)
      }
    }

    void load()
  }, [])

  const handleRequest = async (payload: Parameters<typeof requestStatement>[0]) => {
    try {
      setSubmitting(true)
      const created = await requestStatement(payload)
      const tracked = [
        {
          statementId: created.statementId,
          accountId: payload.accountId,
          requestedAt: new Date().toISOString(),
        },
        ...loadTrackedStatements().filter((item) => item.statementId !== created.statementId),
      ]
      saveTrackedStatements(tracked)
      await syncStatuses(tracked)
      setError('')
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to request statement.')
    } finally {
      setSubmitting(false)
    }
  }

  const accountLookup = useMemo(
    () => new Map(accounts.map((account) => [account.accountId, account.iban])),
    [accounts],
  )

  const handleDownload = async (statementId: string) => {
    const url = await downloadStatement(statementId)
    if (url) {
      window.open(url, '_blank', 'noopener,noreferrer')
    }
  }

  if (loading) {
    return <p>Loading statements…</p>
  }

  return (
    <div className="stack-xl">
      <section>
        <p className="eyebrow">Statements</p>
        <h2>Request and track statements</h2>
        <p className="muted">Tracked statements are stored locally in this browser because the backend contract does not expose a list endpoint.</p>
      </section>

      {error ? <p className="error-text">{error}</p> : null}

      <article>
        <h3>Request a new statement</h3>
        <StatementRequestForm accounts={accounts} submitting={submitting} onSubmit={handleRequest} />
      </article>

      <section>
        <div className="section-header">
          <div>
            <h3>Tracked statements</h3>
            <p className="muted">Refresh the page any time; tracked IDs stay in local storage.</p>
          </div>
          <button type="button" className="secondary" onClick={() => void syncStatuses(loadTrackedStatements())}>
            Refresh status
          </button>
        </div>

        {statements.length === 0 ? (
          <article>
            <p className="muted">No statements requested yet.</p>
          </article>
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Statement ID</th>
                  <th>Account</th>
                  <th>Status</th>
                  <th>Requested</th>
                  <th>Completed</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {statements.map((statement) => (
                  <tr key={statement.statementId}>
                    <td>{statement.statementId}</td>
                    <td>{statement.accountId ? accountLookup.get(statement.accountId) ?? statement.accountId : '—'}</td>
                    <td>{statement.status}</td>
                    <td>{formatDateTime(statement.requestedAt ?? statement.createdAt)}</td>
                    <td>{formatDateTime(statement.completedAt)}</td>
                    <td>
                      <button
                        type="button"
                        className="secondary"
                        disabled={statement.status.toLowerCase() !== 'completed'}
                        onClick={() => void handleDownload(statement.statementId)}
                      >
                        Download
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}

export default StatementsPage
