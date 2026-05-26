import { Link } from 'react-router-dom'
import type { AccountSummary } from '@/types/banking'
import { formatCurrency, titleCase } from '@/utils/format'

interface AccountCardProps {
  account: AccountSummary
}

export const AccountCard = ({ account }: AccountCardProps) => (
  <article className="summary-card">
    <header>
      <p className="eyebrow">{titleCase(account.accountType)}</p>
      <strong>{account.iban}</strong>
    </header>
    <h3>{formatCurrency(account.availableBalance, account.currency)}</h3>
    <p className="muted">Ledger balance: {formatCurrency(account.ledgerBalance, account.currency)}</p>
    <footer className="summary-card-footer">
      <span className={`status-pill status-${account.status.toLowerCase()}`}>{titleCase(account.status)}</span>
      <Link to={`/accounts/${account.accountId}`}>View account</Link>
    </footer>
  </article>
)

export default AccountCard
