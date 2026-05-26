import { createAccountsPrismaMock } from '../support/accountsPrisma'
import { createCardsApiClientMock } from '../support/cardsApiClient'
import { loadModule } from '../support/moduleLoader'
import * as accountsHarness from '../support/accountsHarness'

jest.mock('../support/accountsPrisma')
jest.mock('../support/cardsApiClient')

const statementModule = loadModule<any>(
  ['../../src/services/statementService', '../../services/statementService'],
  accountsHarness,
)
const createStatementService =
  statementModule.createStatementService ?? statementModule.default
const mockedCreateAccountsPrismaMock =
  createAccountsPrismaMock as jest.MockedFunction<typeof createAccountsPrismaMock>
const mockedCreateCardsApiClientMock =
  createCardsApiClientMock as jest.MockedFunction<typeof createCardsApiClientMock>

function buildPrismaMock() {
  return {
    transaction: {
      findMany: jest.fn(),
    },
    statement: {
      create: jest.fn(),
    },
  }
}

function buildCardsApiClientMock() {
  return {
    getTransactionsByAccount: jest.fn(),
  }
}

describe('statementService', () => {
  let prisma: any
  let cardsApiClient: any
  let service: any

  beforeEach(() => {
    mockedCreateAccountsPrismaMock.mockImplementation(() => buildPrismaMock())
    mockedCreateCardsApiClientMock.mockImplementation(() =>
      buildCardsApiClientMock(),
    )
    prisma = mockedCreateAccountsPrismaMock()
    cardsApiClient = mockedCreateCardsApiClientMock()
    service = createStatementService({ prisma, cardsApiClient })
  })

  afterEach(() => {
    jest.clearAllMocks()
    jest.resetAllMocks()
  })

  it('creates a statement from account movements', async () => {
    prisma.transaction.findMany.mockResolvedValue([
      { transaction_id: 'txn-1', amount: 100, transaction_type: 'credit' },
    ])
    prisma.statement.create.mockResolvedValue({
      statement_id: 'stmt-1',
      status: 'completed',
    })

    const result = await service.createStatement({
      accountId: 'acc-1',
      from: '2026-05-01T00:00:00Z',
      to: '2026-05-31T23:59:59Z',
      includeCards: false,
      exportFormat: 'pdf',
    })

    expect(result).toEqual(
      expect.objectContaining({
        statementId: 'stmt-1',
        includeCards: false,
        transactions: [{ transaction_id: 'txn-1', amount: 100, transaction_type: 'credit' }],
        cardTransactions: [],
        warnings: [],
      }),
    )
    expect(prisma.statement.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          account_id: 'acc-1',
          include_cards: false,
          export_format: 'pdf',
        }),
      }),
    )
    expect(cardsApiClient.getTransactionsByAccount).not.toHaveBeenCalled()
  })

  it('includes card transactions when requested', async () => {
    prisma.transaction.findMany.mockResolvedValue([
      { transaction_id: 'txn-1', amount: 100, transaction_type: 'credit' },
    ])
    prisma.statement.create.mockResolvedValue({
      statement_id: 'stmt-2',
      status: 'completed',
    })
    cardsApiClient.getTransactionsByAccount.mockResolvedValue([
      { card_transaction_id: 'card-txn-1', amount: 40, merchant_name: 'Coffee Shop' },
    ])

    const result = await service.createStatement({
      accountId: 'acc-1',
      from: '2026-05-01T00:00:00Z',
      to: '2026-05-31T23:59:59Z',
      includeCards: true,
      exportFormat: 'pdf',
    })

    expect(cardsApiClient.getTransactionsByAccount).toHaveBeenCalledWith({
      accountId: 'acc-1',
      from: '2026-05-01T00:00:00Z',
      to: '2026-05-31T23:59:59Z',
    })
    expect(result.cardTransactions).toEqual([
      { card_transaction_id: 'card-txn-1', amount: 40, merchant_name: 'Coffee Shop' },
    ])
  })

  it('gracefully degrades when the Cards API is unavailable', async () => {
    prisma.transaction.findMany.mockResolvedValue([
      { transaction_id: 'txn-1', amount: 100, transaction_type: 'credit' },
    ])
    prisma.statement.create.mockResolvedValue({
      statement_id: 'stmt-3',
      status: 'completed',
    })
    cardsApiClient.getTransactionsByAccount.mockRejectedValue(
      new Error('Cards API unavailable'),
    )

    const result = await service.createStatement({
      accountId: 'acc-1',
      from: '2026-05-01T00:00:00Z',
      to: '2026-05-31T23:59:59Z',
      includeCards: true,
      exportFormat: 'csv',
    })

    expect(result.cardTransactions).toEqual([])
    expect(result.warnings).toEqual(
      expect.arrayContaining([expect.stringMatching(/cards api unavailable/i)]),
    )
    expect(result.status).toBe('completed')
  })
})
