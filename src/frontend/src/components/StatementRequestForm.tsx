import { useState } from 'react'
import type { AccountSummary, StatementRequestPayload } from '@/types/banking'
import { toApiDate } from '@/utils/format'

interface StatementRequestFormProps {
  accounts: AccountSummary[]
  submitting?: boolean
  onSubmit: (payload: StatementRequestPayload) => Promise<void> | void
}

export const StatementRequestForm = ({ accounts, submitting = false, onSubmit }: StatementRequestFormProps) => {
  const [accountId, setAccountId] = useState(accounts[0]?.accountId ?? '')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [includeCards, setIncludeCards] = useState(true)
  const [exportFormat, setExportFormat] = useState<'pdf' | 'csv'>('pdf')
  const [error, setError] = useState('')

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const fromValue = toApiDate(from)
    const toValue = toApiDate(to, true)

    if (!accountId || !fromValue || !toValue) {
      setError('Account, from date, and to date are required.')
      return
    }

    if (new Date(fromValue) > new Date(toValue)) {
      setError('From date must be before the end date.')
      return
    }

    setError('')
    await onSubmit({ accountId, from: fromValue, to: toValue, includeCards, exportFormat })
  }

  return (
    <form onSubmit={handleSubmit} className="stack-lg">
      <div className="grid two-up">
        <label>
          Account
          <select value={accountId} onChange={(event) => setAccountId(event.target.value)}>
            {accounts.map((account) => (
              <option key={account.accountId} value={account.accountId}>
                {account.iban}
              </option>
            ))}
          </select>
        </label>

        <label>
          Export format
          <select value={exportFormat} onChange={(event) => setExportFormat(event.target.value as 'pdf' | 'csv')}>
            <option value="pdf">PDF</option>
            <option value="csv">CSV</option>
          </select>
        </label>
      </div>

      <div className="grid three-up align-end">
        <label>
          From
          <input type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
        </label>

        <label>
          To
          <input type="date" value={to} onChange={(event) => setTo(event.target.value)} />
        </label>

        <label className="checkbox-row">
          <input type="checkbox" checked={includeCards} onChange={(event) => setIncludeCards(event.target.checked)} />
          Include card activity
        </label>
      </div>

      {error ? <p role="alert" className="error-text">{error}</p> : null}

      <button type="submit" disabled={submitting || accounts.length === 0}>
        {submitting ? 'Requesting statement…' : 'Request statement'}
      </button>
    </form>
  )
}

export default StatementRequestForm
