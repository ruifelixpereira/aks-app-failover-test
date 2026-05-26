import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { createTransfer, getAccounts } from '@/api/accounts'
import TransferForm from '@/components/TransferForm'
import type { AccountSummary, CreateTransferPayload, TransferResult } from '@/types/banking'

export const TransferPage = () => {
  const [searchParams] = useSearchParams()
  const [accounts, setAccounts] = useState<AccountSummary[]>([])
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<TransferResult | null>(null)

  useEffect(() => {
    const load = async () => {
      try {
        setAccounts(await getAccounts())
        setError('')
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : 'Unable to load accounts for transfers.')
      }
    }

    void load()
  }, [])

  const handleSubmit = async (accountId: string, payload: CreateTransferPayload) => {
    try {
      setSubmitting(true)
      const transferResult = await createTransfer(accountId, payload)
      setResult(transferResult)
      setError('')
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Unable to submit transfer.')
      setResult(null)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="stack-xl">
      <section>
        <p className="eyebrow">Transfer</p>
        <h2>Execute a customer transfer</h2>
        <p className="muted">Create a transfer against the Accounts API using the selected source account.</p>
      </section>

      {error ? <p className="error-text">{error}</p> : null}
      {result ? <p className="success-text">Transfer {result.status}. {result.transferId ? `Reference: ${result.transferId}` : ''}</p> : null}

      <article>
        <TransferForm
          accounts={accounts}
          defaultSourceAccountId={searchParams.get('accountId') ?? undefined}
          submitting={submitting}
          onSubmit={handleSubmit}
        />
      </article>
    </div>
  )
}

export default TransferPage
