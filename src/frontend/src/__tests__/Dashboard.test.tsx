import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import DashboardPage from '@/pages/DashboardPage'

vi.mock('@/api/accounts', () => ({
  getAccounts: vi.fn(),
}))

vi.mock('@/api/cards', () => ({
  getCards: vi.fn(),
}))

const { getAccounts } = await import('@/api/accounts')
const { getCards } = await import('@/api/cards')

beforeEach(() => {
  vi.mocked(getAccounts).mockResolvedValue([
    {
      accountId: 'acc-1',
      iban: 'PT50 0002 0000 1234',
      accountType: 'checking',
      currency: 'EUR',
      availableBalance: 950.5,
      ledgerBalance: 950.5,
      status: 'active',
    },
  ])
  vi.mocked(getCards).mockResolvedValue([
    {
      cardId: 'card-1',
      linkedAccountId: 'acc-1',
      maskedPan: '•••• •••• •••• 1234',
      last4: '1234',
      cardNetwork: 'Visa',
      cardType: 'debit',
      status: 'active',
    },
  ])
})

describe('DashboardPage', () => {
  it('renders account and card summaries', async () => {
    render(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>,
    )

    await waitFor(() => expect(screen.getByText(/your banking overview/i)).toBeInTheDocument())
    expect(screen.getByText(/PT50 0002 0000 1234/i)).toBeInTheDocument()
    expect(screen.getByText(/•••• •••• •••• 1234/i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /see all accounts/i })).toBeInTheDocument()
  })
})
