import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import TransferForm from '@/components/TransferForm'

const accounts = [
  {
    accountId: 'acc-1',
    iban: 'PT50 0002 0000 1234',
    accountType: 'checking',
    currency: 'EUR',
    availableBalance: 1000,
    ledgerBalance: 1000,
    status: 'active',
  },
  {
    accountId: 'acc-2',
    iban: 'PT50 0002 0000 5678',
    accountType: 'savings',
    currency: 'EUR',
    availableBalance: 500,
    ledgerBalance: 500,
    status: 'active',
  },
]

describe('TransferForm', () => {
  it('blocks same-account transfers', async () => {
    const user = userEvent.setup()
    render(<TransferForm accounts={accounts} />)

    await user.type(screen.getByLabelText(/destination account/i), 'acc-1')
    await user.type(screen.getByLabelText(/amount/i), '10')
    await user.click(screen.getByRole('button', { name: /transfer/i }))

    expect(screen.getByRole('alert')).toHaveTextContent(/must be different/i)
  })

  it('submits valid transfers', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    render(<TransferForm accounts={accounts} onSubmit={onSubmit} />)

    await user.selectOptions(screen.getByLabelText(/from account/i), 'acc-1')
    await user.type(screen.getByLabelText(/destination account/i), 'acc-2')
    await user.type(screen.getByLabelText(/amount/i), '15.50')
    await user.click(screen.getByRole('button', { name: /transfer/i }))

    expect(onSubmit).toHaveBeenCalledWith('acc-1', expect.objectContaining({
      destinationAccountId: 'acc-2',
      amount: 15.5,
    }))
  })
})
