import { useMemo, useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { getStoredToken, setStoredToken } from '@/api/http'

const navItems = [
  { to: '/', label: 'Dashboard' },
  { to: '/accounts', label: 'Accounts' },
  { to: '/transfer', label: 'Transfer' },
  { to: '/cards', label: 'Cards' },
  { to: '/statements', label: 'Statements' },
]

export const Layout = () => {
  const [tokenDraft, setTokenDraft] = useState(getStoredToken())
  const [statusMessage, setStatusMessage] = useState('')

  const tokenPreview = useMemo(() => {
    if (!tokenDraft.trim()) {
      return 'No token saved'
    }

    return `${tokenDraft.slice(0, 12)}…`
  }, [tokenDraft])

  const handleSaveToken = () => {
    setStoredToken(tokenDraft)
    setStatusMessage(tokenDraft.trim() ? 'JWT token saved for API requests.' : 'JWT token cleared.')
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div>
          <p className="eyebrow">Customer portal</p>
          <h1>Banking Portal</h1>
          <p className="muted">Accounts, cards, transfers, and statement tracking in one place.</p>
        </div>

        <nav>
          <ul>
            {navItems.map((item) => (
              <li key={item.to}>
                <NavLink to={item.to} end={item.to === '/'} className={({ isActive }) => (isActive ? 'active' : '')}>
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <article>
          <h3>JWT bearer token</h3>
          <label htmlFor="jwt-token">Token</label>
          <input
            id="jwt-token"
            name="jwt-token"
            placeholder="Paste bearer token"
            value={tokenDraft}
            onChange={(event) => setTokenDraft(event.target.value)}
          />
          <div className="actions-row">
            <button type="button" onClick={handleSaveToken}>
              Save token
            </button>
            <button type="button" className="secondary" onClick={() => setTokenDraft('')}>
              Clear draft
            </button>
          </div>
          <small>Current token: {tokenPreview}</small>
          {statusMessage ? <small className="success-text">{statusMessage}</small> : null}
        </article>
      </aside>

      <div className="page-shell">
        <header className="topbar">
          <div>
            <p className="eyebrow">Secure customer view</p>
            <strong>JWT-authenticated access to Accounts and Cards APIs</strong>
          </div>
          <a href="https://react.dev" target="_blank" rel="noreferrer">
            React + TypeScript
          </a>
        </header>

        <main className="main-content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

export default Layout
