import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getAccount, getBalance, getTransactions } from '@/api/accounts'
import TransactionList from '@/components/TransactionList'
import type { AccountDetail, BalanceResponse, Pagination, TransactionRow } from '@/types/banking'
import { formatCurrency, toApiDate, titleCase } from '@/utils/format'

const initialPagination: Pagination = { page: 1, pageSize: 10, totalItems: 0, totalPages: 1 }

export const AccountDetailPage = () => {
  const { accountId = '' } = useParams()
  const [account, setAccount] = useState<AccountDetail | null>(null)
  const [balance, setBalance] = useState<BalanceResponse | null>(null)
  const [transactions, setTransactions] = useState<TransactionRow[]>([])
  const [pagination, setPagination] = useState<Pagination>(initialPagination)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [page, setPage] = useState(1)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true)
        const [accountResult, balanceResult, transactionsResult] = await Promise.all([
          getAccount(accountId),
          getBalance(accountId),
          getTransactions(accountId, {
            page,
            pageSize: 10,
            from: toApiDate(from),
            to: toApiDate(to, true),
          }),
        ])

        setAccount(accountResult)
        setBalance(balanceResult)
        setTransactions(
          transactionsResult.items.map((item) => ({
            id: item.transactionId,
            title: item.description,
            subtitle: [item.reference, item.counterpartyAccountId].filter(Boolean).join(' · '),
            amount: item.amount,
            currency: item.currency,
            bookedAt: item.bookedAt,
            badge: titleCase(item.transactionType),
          })),
        )
        setPagination(transactionsResult.pagination)
        setError('')
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : 'Unable to load account details.')
      } finally {
        setLoading(false)
      }
    }

    if (accountId) {
      void load()
    }
  }, [accountId, page, from, to])

  const currency = useMemo(() => balance?.currency ?? account?.currency ?? 'EUR', [account, balance])

  if (loading) {
    return <p>Loading account details…</p>
  }

  if (!account) {
    return <p className="error-text">Account not found.</p>
  }

  return (
    <div className="stack-xl">
      <section className="section-header">
        <div>
          <p className="eyebrow">Account detail</p>
          <h2>{account.iban}</h2>
          <p className="muted">{titleCase(account.accountType)} account · {titleCase(account.status)}</p>
        </div>
        <Link to={`/transfer?accountId=${account.accountId}`} role="button">
          Transfer from this account
        </Link>
      </section>

      {error ? <p className="error-text">{error}</p> : null}

      <section className="card-grid compact-grid">
        <article>
          <h3>Available balance</h3>
          <strong>{formatCurrency(balance?.availableBalance ?? account.availableBalance, currency)}</strong>
        </article>
        <article>
          <h3>Ledger balance</h3>
          <strong>{formatCurrency(balance?.ledgerBalance ?? account.ledgerBalance, currency)}</strong>
        </article>
        <article>
          <h3>Status</h3>
          <strong>{titleCase(account.status)}</strong>
        </article>
      </section>

      <article>
        <div className="grid three-up align-end">
          <label>
            From date
            <input type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
          </label>
          <label>
            To date
            <input type="date" value={to} onChange={(event) => setTo(event.target.value)} />
          </label>
          <button type="button" className="secondary" onClick={() => { setFrom(''); setTo(''); setPage(1) }}>
            Clear filters
          </button>
        </div>
      </article>

      <TransactionList
        items={transactions}
        pagination={pagination}
        onPageChange={setPage}
        emptyMessage="No transactions matched the selected filters."
      />
    </div>
  )
}

export default AccountDetailPage
