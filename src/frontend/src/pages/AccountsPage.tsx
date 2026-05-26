import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getAccounts } from '@/api/accounts'
import type { AccountSummary } from '@/types/banking'
import { formatCurrency, titleCase } from '@/utils/format'

export const AccountsPage = () => {
  const [accounts, setAccounts] = useState<AccountSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const load = async () => {
      try {
        setAccounts(await getAccounts())
        setError('')
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : 'Unable to load accounts.')
      } finally {
        setLoading(false)
      }
    }

    void load()
  }, [])

  if (loading) {
    return <p>Loading accounts…</p>
  }

  return (
    <div className="stack-xl">
      <section className="section-header">
        <div>
          <p className="eyebrow">Accounts</p>
          <h2>Customer accounts</h2>
          <p className="muted">Balances, account status, and direct access to account details.</p>
        </div>
      </section>

      {error ? <p className="error-text">{error}</p> : null}

      <div className="table-wrapper">
        <table>
          <thead>
            <tr>
              <th>IBAN</th>
              <th>Type</th>
              <th>Status</th>
              <th>Available</th>
              <th>Ledger</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {accounts.map((account) => (
              <tr key={account.accountId}>
                <td>{account.iban}</td>
                <td>{titleCase(account.accountType)}</td>
                <td>{titleCase(account.status)}</td>
                <td>{formatCurrency(account.availableBalance, account.currency)}</td>
                <td>{formatCurrency(account.ledgerBalance, account.currency)}</td>
                <td>
                  <Link to={`/accounts/${account.accountId}`}>Details</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default AccountsPage
