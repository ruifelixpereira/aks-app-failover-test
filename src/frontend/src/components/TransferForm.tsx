import { useMemo, useState } from 'react'
import type { AccountSummary, CreateTransferPayload } from '@/types/banking'

interface TransferFormProps {
  accounts: AccountSummary[]
  defaultSourceAccountId?: string
  submitting?: boolean
  onSubmit?: (accountId: string, payload: CreateTransferPayload) => Promise<void> | void
}

export const TransferForm = ({
  accounts,
  defaultSourceAccountId,
  submitting = false,
  onSubmit = async () => undefined,
}: TransferFormProps) => {
  const initialAccountId = defaultSourceAccountId ?? accounts[0]?.accountId ?? ''
  const [fromAccountId, setFromAccountId] = useState(initialAccountId)
  const [destinationAccountId, setDestinationAccountId] = useState('')
  const [amount, setAmount] = useState('')
  const [currency, setCurrency] = useState(accounts[0]?.currency ?? 'EUR')
  const [reference, setReference] = useState('')
  const [error, setError] = useState('')

  const selectedAccount = useMemo(
    () => accounts.find((account) => account.accountId === fromAccountId),
    [accounts, fromAccountId],
  )

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!fromAccountId || !destinationAccountId) {
      setError('Source and destination accounts are required.')
      return
    }

    if (fromAccountId === destinationAccountId) {
      setError('Source and destination accounts must be different.')
      return
    }

    if (Number(amount) <= 0) {
      setError('Transfer amount must be greater than zero.')
      return
    }

    setError('')
    await onSubmit(fromAccountId, {
      destinationAccountId,
      amount: Number(amount),
      currency,
      reference,
    })
  }

  return (
    <form onSubmit={handleSubmit} className="stack-lg">
      <div className="grid two-up">
        <label>
          From account
          <select
            aria-label="From account"
            value={fromAccountId}
            onChange={(event) => {
              const accountId = event.target.value
              setFromAccountId(accountId)
              const account = accounts.find((item) => item.accountId === accountId)
              if (account) {
                setCurrency(account.currency)
              }
            }}
          >
            {accounts.map((account) => (
              <option key={account.accountId} value={account.accountId}>
                {account.iban} · {account.currency}
              </option>
            ))}
          </select>
        </label>

        <label>
          Destination account
          <input
            aria-label="Destination account"
            value={destinationAccountId}
            onChange={(event) => setDestinationAccountId(event.target.value)}
            placeholder="Destination account ID"
          />
        </label>
      </div>

      <div className="grid three-up">
        <label>
          Amount
          <input
            aria-label="Amount"
            type="number"
            min="0"
            step="0.01"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            placeholder="0.00"
          />
        </label>

        <label>
          Currency
          <input value={currency} onChange={(event) => setCurrency(event.target.value.toUpperCase())} maxLength={3} />
        </label>

        <label>
          Reference
          <input value={reference} onChange={(event) => setReference(event.target.value)} placeholder="Optional payment reference" />
        </label>
      </div>

      {selectedAccount ? (
        <small className="muted">Available balance: {selectedAccount.availableBalance.toFixed(2)} {selectedAccount.currency}</small>
      ) : null}

      {error ? <p role="alert" className="error-text">{error}</p> : null}

      <button type="submit" disabled={submitting || accounts.length === 0}>
        {submitting ? 'Submitting transfer…' : 'Transfer'}
      </button>
    </form>
  )
}

export default TransferForm
