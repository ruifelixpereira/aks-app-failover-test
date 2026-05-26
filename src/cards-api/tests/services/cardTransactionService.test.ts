import { createCardsPrismaMock } from '../support/cardsPrisma'
import { loadModule } from '../support/moduleLoader'
import * as cardsHarness from '../support/cardsHarness'

jest.mock('../support/cardsPrisma')

const cardTransactionModule = loadModule<any>(
  [
    '../../src/services/cardTransactionService',
    '../../services/cardTransactionService',
  ],
  cardsHarness,
)
const createCardTransactionService =
  cardTransactionModule.createCardTransactionService ?? cardTransactionModule.default
const mockedCreateCardsPrismaMock =
  createCardsPrismaMock as jest.MockedFunction<typeof createCardsPrismaMock>

function buildPrismaMock() {
  return {
    cardTransaction: {
      findMany: jest.fn(),
      count: jest.fn(),
    },
  }
}

describe('cardTransactionService', () => {
  let prisma: any
  let service: any

  beforeEach(() => {
    mockedCreateCardsPrismaMock.mockImplementation(() => buildPrismaMock())
    prisma = mockedCreateCardsPrismaMock()
    service = createCardTransactionService({ prisma })
  })

  afterEach(() => {
    jest.clearAllMocks()
    jest.resetAllMocks()
  })

  it('gets transactions with pagination metadata', async () => {
    prisma.cardTransaction.findMany.mockResolvedValue([
      { card_transaction_id: 'ctx-1', amount: 12.5 },
      { card_transaction_id: 'ctx-2', amount: 25 },
    ])
    prisma.cardTransaction.count.mockResolvedValue(5)

    const result = await service.getTransactions({
      cardId: 'card-1',
      page: 2,
      pageSize: 2,
    })

    expect(prisma.cardTransaction.findMany).toHaveBeenCalledWith({
      where: { card_id: 'card-1' },
      orderBy: { booked_at: 'desc' },
      skip: 2,
      take: 2,
    })
    expect(result).toEqual(
      expect.objectContaining({
        page: 2,
        pageSize: 2,
        total: 5,
        totalPages: 3,
        hasNextPage: true,
        items: [
          { card_transaction_id: 'ctx-1', amount: 12.5 },
          { card_transaction_id: 'ctx-2', amount: 25 },
        ],
      }),
    )
  })

  it('applies date range filtering', async () => {
    prisma.cardTransaction.findMany.mockResolvedValue([
      { card_transaction_id: 'ctx-1', booked_at: '2026-05-03T10:00:00Z' },
    ])
    prisma.cardTransaction.count.mockResolvedValue(1)

    await service.getTransactions({
      cardId: 'card-1',
      from: '2026-05-01T00:00:00Z',
      to: '2026-05-31T23:59:59Z',
      page: 1,
      pageSize: 10,
    })

    expect(prisma.cardTransaction.findMany).toHaveBeenCalledWith({
      where: {
        card_id: 'card-1',
        booked_at: {
          gte: '2026-05-01T00:00:00Z',
          lte: '2026-05-31T23:59:59Z',
        },
      },
      orderBy: { booked_at: 'desc' },
      skip: 0,
      take: 10,
    })
  })

  it('returns empty results when a page is beyond the available range', async () => {
    prisma.cardTransaction.findMany.mockResolvedValue([])
    prisma.cardTransaction.count.mockResolvedValue(2)

    const result = await service.getTransactions({
      cardId: 'card-1',
      page: 3,
      pageSize: 2,
    })

    expect(result).toEqual(
      expect.objectContaining({
        page: 3,
        pageSize: 2,
        total: 2,
        totalPages: 1,
        hasNextPage: false,
        items: [],
      }),
    )
  })

  it('fails on invalid date ranges', async () => {
    await expect(
      service.getTransactions({
        cardId: 'card-1',
        from: '2026-06-01T00:00:00Z',
        to: '2026-05-01T00:00:00Z',
      }),
    ).rejects.toThrow(/invalid date range/i)

    expect(prisma.cardTransaction.findMany).not.toHaveBeenCalled()
  })

  it('fails when pageSize is zero', async () => {
    await expect(
      service.getTransactions({
        cardId: 'card-1',
        page: 1,
        pageSize: 0,
      }),
    ).rejects.toThrow(/pagesize must be greater than zero/i)

    expect(prisma.cardTransaction.findMany).not.toHaveBeenCalled()
  })

  it('returns an empty set when no transactions match', async () => {
    prisma.cardTransaction.findMany.mockResolvedValue([])
    prisma.cardTransaction.count.mockResolvedValue(0)

    const result = await service.getTransactions({
      cardId: 'card-1',
      page: 1,
      pageSize: 20,
    })

    expect(result).toEqual({
      page: 1,
      pageSize: 20,
      total: 0,
      totalPages: 0,
      hasNextPage: false,
      items: [],
    })
  })
})
