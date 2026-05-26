import { createAccountsPrismaMock } from '../support/accountsPrisma'
import { loadModule } from '../support/moduleLoader'
import * as accountsHarness from '../support/accountsHarness'

jest.mock('../support/accountsPrisma')

const accountModule = loadModule<any>(
  ['../../src/services/accountService', '../../services/accountService'],
  accountsHarness,
)
const createAccountService =
  accountModule.createAccountService ?? accountModule.default
const mockedCreateAccountsPrismaMock =
  createAccountsPrismaMock as jest.MockedFunction<typeof createAccountsPrismaMock>

function buildPrismaMock() {
  return {
    account: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
    },
  }
}

describe('accountService', () => {
  let prisma: any
  let service: any

  beforeEach(() => {
    mockedCreateAccountsPrismaMock.mockImplementation(() => buildPrismaMock())
    prisma = mockedCreateAccountsPrismaMock()
    service = createAccountService({ prisma })
  })

  afterEach(() => {
    jest.clearAllMocks()
    jest.resetAllMocks()
  })

  it('gets accounts for a customer', async () => {
    prisma.account.findMany.mockResolvedValue([
      { account_id: 'acc-1', currency: 'EUR', available_balance: 100, status: 'active' },
      { account_id: 'acc-2', currency: 'EUR', available_balance: 250, status: 'active' },
    ])

    const result = await service.getAccounts('cust-1')

    expect(result).toHaveLength(2)
    expect(prisma.account.findMany).toHaveBeenCalledWith({
      where: { customer_id: 'cust-1' },
      orderBy: { created_at: 'desc' },
    })
  })

  it('gets balance for an account', async () => {
    prisma.account.findUnique.mockResolvedValue({
      account_id: 'acc-1',
      currency: 'EUR',
      available_balance: 1200.5,
      ledger_balance: 1210.5,
    })

    const result = await service.getBalance('acc-1')

    expect(result).toEqual({
      accountId: 'acc-1',
      currency: 'EUR',
      availableBalance: 1200.5,
      ledgerBalance: 1210.5,
    })
    expect(prisma.account.findUnique).toHaveBeenCalledWith({
      where: { account_id: 'acc-1' },
    })
  })

  it('fails when an account is not found', async () => {
    prisma.account.findUnique.mockResolvedValue(null)

    await expect(service.getBalance('missing-account')).rejects.toThrow(
      /account not found/i,
    )
  })
})
