import { createAccountsPrismaMock } from '../support/accountsPrisma'
import { loadModule } from '../support/moduleLoader'
import * as accountsHarness from '../support/accountsHarness'

jest.mock('../support/accountsPrisma')

const transferModule = loadModule<any>(
  ['../../src/services/transferService', '../../services/transferService'],
  accountsHarness,
)
const createTransferService =
  transferModule.createTransferService ?? transferModule.default
const mockedCreateAccountsPrismaMock =
  createAccountsPrismaMock as jest.MockedFunction<typeof createAccountsPrismaMock>

function buildPrismaMock() {
  const tx = {
    account: {
      findUnique: jest.fn(),
      updateMany: jest.fn(),
    },
    transaction: {
      create: jest.fn(),
    },
  }

  return {
    prisma: {
      account: tx.account,
      transaction: tx.transaction,
      $transaction: jest.fn(async (callback: (client: typeof tx) => unknown) =>
        callback(tx),
      ),
    },
    tx,
  }
}

describe('transferService', () => {
  let prisma: any
  let tx: any
  let service: any

  beforeEach(() => {
    mockedCreateAccountsPrismaMock.mockImplementation(() => buildPrismaMock())
    ;({ prisma, tx } = mockedCreateAccountsPrismaMock() as {
      prisma: any
      tx: any
    })
    service = createTransferService({ prisma })
  })

  afterEach(() => {
    jest.clearAllMocks()
    jest.resetAllMocks()
  })

  it('transfers funds successfully between different accounts', async () => {
    tx.account.findUnique
      .mockResolvedValueOnce({ account_id: 'acc-source', available_balance: 500 })
      .mockResolvedValueOnce({ account_id: 'acc-destination', available_balance: 125 })
    tx.account.updateMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 1 })
    tx.transaction.create
      .mockResolvedValueOnce({ transaction_id: 'txn-debit' })
      .mockResolvedValueOnce({ transaction_id: 'txn-credit' })

    const result = await service.transfer({
      sourceAccountId: 'acc-source',
      destinationAccountId: 'acc-destination',
      amount: 125.4,
      currency: 'EUR',
      reference: 'Rent May',
      expectedSourceRowVersion: 'rv-1',
    })

    expect(result).toEqual(
      expect.objectContaining({
        sourceAccountId: 'acc-source',
        destinationAccountId: 'acc-destination',
        amount: 125.4,
        currency: 'EUR',
        debitTransactionId: 'txn-debit',
        creditTransactionId: 'txn-credit',
      }),
    )
    expect(prisma.$transaction).toHaveBeenCalledTimes(1)
    expect(tx.account.updateMany).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        where: expect.objectContaining({
          account_id: 'acc-source',
          row_version: 'rv-1',
        }),
      }),
    )
    expect(tx.transaction.create).toHaveBeenCalledTimes(2)
  })

  it('fails when the source account has insufficient funds', async () => {
    tx.account.findUnique
      .mockResolvedValueOnce({ account_id: 'acc-source', available_balance: 20 })
      .mockResolvedValueOnce({ account_id: 'acc-destination', available_balance: 10 })

    await expect(
      service.transfer({
        sourceAccountId: 'acc-source',
        destinationAccountId: 'acc-destination',
        amount: 50,
        currency: 'EUR',
      }),
    ).rejects.toThrow(/insufficient funds/i)

    expect(tx.account.updateMany).not.toHaveBeenCalled()
    expect(tx.transaction.create).not.toHaveBeenCalled()
  })

  it('fails when the transfer targets the same account', async () => {
    await expect(
      service.transfer({
        sourceAccountId: 'acc-1',
        destinationAccountId: 'acc-1',
        amount: 10,
        currency: 'EUR',
      }),
    ).rejects.toThrow(/same account/i)

    expect(tx.account.findUnique).not.toHaveBeenCalled()
  })

  it.each([0, -25, Number.NaN])(
    'fails when the amount is invalid (%s)',
    async (amount) => {
      await expect(
        service.transfer({
          sourceAccountId: 'acc-source',
          destinationAccountId: 'acc-destination',
          amount,
          currency: 'EUR',
        }),
      ).rejects.toThrow(/greater than zero/i)
    },
  )

  it('fails on optimistic locking conflicts during concurrent transfers', async () => {
    tx.account.findUnique
      .mockResolvedValueOnce({ account_id: 'acc-source', available_balance: 500 })
      .mockResolvedValueOnce({ account_id: 'acc-destination', available_balance: 125 })
    tx.account.updateMany.mockResolvedValueOnce({ count: 0 })

    await expect(
      service.transfer({
        sourceAccountId: 'acc-source',
        destinationAccountId: 'acc-destination',
        amount: 100,
        currency: 'EUR',
        expectedSourceRowVersion: 'rv-stale',
      }),
    ).rejects.toThrow(/optimistic|concurrent/i)

    expect(tx.transaction.create).not.toHaveBeenCalled()
  })
})
