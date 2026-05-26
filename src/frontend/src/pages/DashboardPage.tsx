import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { getAccounts } from '@/api/accounts'
import { getCards } from '@/api/cards'
import AccountCard from '@/components/AccountCard'
import CardCard from '@/components/CardCard'
import type { AccountSummary, CardSummary } from '@/types/banking'
import { formatCurrency } from '@/utils/format'

export const DashboardPage = () => {
  const [accounts, setAccounts] = useState<AccountSummary[]>([])
  const [cards, setCards] = useState<CardSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true)
        const [accountsResult, cardsResult] = await Promise.all([getAccounts(), getCards()])
        setAccounts(accountsResult)
        setCards(cardsResult)
        setError('')
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : 'Unable to load dashboard data.')
      } finally {
        setLoading(false)
      }
    }

    void load()
  }, [])

  const totals = useMemo(() => {
    const totalAvailable = accounts.reduce((sum, account) => sum + account.availableBalance, 0)
    const activeCards = cards.filter((card) => card.status.toLowerCase() === 'active').length
    return { totalAvailable, activeCards }
  }, [accounts, cards])

  if (loading) {
    return <p>Loading dashboard…</p>
  }

  return (
    <div className="stack-xl">
      <section className="hero-panel">
        <div>
          <p className="eyebrow">Dashboard</p>
          <h2>Your banking overview</h2>
          <p className="muted">Track balances, cards, and key customer actions without leaving the portal.</p>
        </div>
        <div className="hero-metrics">
          <article>
            <span className="eyebrow">Accounts</span>
            <strong>{accounts.length}</strong>
          </article>
          <article>
            <span className="eyebrow">Available balance</span>
            <strong>{formatCurrency(totals.totalAvailable, accounts[0]?.currency ?? 'EUR')}</strong>
          </article>
          <article>
            <span className="eyebrow">Active cards</span>
            <strong>{totals.activeCards}</strong>
          </article>
        </div>
      </section>

      {error ? <p className="error-text">{error}</p> : null}

      <section className="section-header">
        <div>
          <h2>Account summary</h2>
          <p className="muted">Quick view of balances and statuses.</p>
        </div>
        <Link to="/accounts">See all accounts</Link>
      </section>
      <div className="card-grid">
        {accounts.slice(0, 3).map((account) => (
          <AccountCard key={account.accountId} account={account} />
        ))}
      </div>

      <section className="section-header">
        <div>
          <h2>Cards summary</h2>
          <p className="muted">Customer card estate at a glance.</p>
        </div>
        <Link to="/cards">See all cards</Link>
      </section>
      <div className="card-grid">
        {cards.slice(0, 3).map((card) => (
          <CardCard key={card.cardId} card={card} />
        ))}
      </div>

      <section className="card-grid compact-grid">
        <article>
          <h3>Move money</h3>
          <p className="muted">Initiate a transfer between accounts with customer-entered details.</p>
          <Link to="/transfer" role="button">
            Open transfer form
          </Link>
        </article>
        <article>
          <h3>Statements</h3>
          <p className="muted">Request account statements and track generated files in one place.</p>
          <Link to="/statements" role="button" className="secondary">
            Manage statements
          </Link>
        </article>
      </section>
    </div>
  )
}

export default DashboardPage
