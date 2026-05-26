import { createCardsPrismaMock } from '../support/cardsPrisma'
import { loadModule } from '../support/moduleLoader'
import * as cardsHarness from '../support/cardsHarness'

jest.mock('../support/cardsPrisma')

const cardModule = loadModule<any>(
  ['../../src/services/cardService', '../../services/cardService'],
  cardsHarness,
)
const createCardService = cardModule.createCardService ?? cardModule.default
const mockedCreateCardsPrismaMock =
  createCardsPrismaMock as jest.MockedFunction<typeof createCardsPrismaMock>

function buildPrismaMock() {
  return {
    card: {
      findUnique: jest.fn(),
      update: jest.fn(),
      findMany: jest.fn(),
    },
  }
}

describe('cardService', () => {
  let prisma: any
  let service: any

  beforeEach(() => {
    mockedCreateCardsPrismaMock.mockImplementation(() => buildPrismaMock())
    prisma = mockedCreateCardsPrismaMock()
    service = createCardService({ prisma })
  })

  afterEach(() => {
    jest.clearAllMocks()
    jest.resetAllMocks()
  })

  it('blocks a card successfully', async () => {
    prisma.card.findUnique.mockResolvedValue({ card_id: 'card-1', status: 'active' })
    prisma.card.update.mockResolvedValue({ card_id: 'card-1', status: 'blocked' })

    const result = await service.blockCard({
      cardId: 'card-1',
      reason: 'customer_reported_lost',
    })

    expect(result).toEqual({ card_id: 'card-1', status: 'blocked' })
    expect(prisma.card.update).toHaveBeenCalledWith({
      where: { card_id: 'card-1' },
      data: {
        status: 'blocked',
        block_reason: 'customer_reported_lost',
      },
    })
  })

  it('fails when blocking an already blocked card', async () => {
    prisma.card.findUnique.mockResolvedValue({ card_id: 'card-1', status: 'blocked' })

    await expect(
      service.blockCard({
        cardId: 'card-1',
        reason: 'customer_reported_lost',
      }),
    ).rejects.toThrow(/already blocked/i)

    expect(prisma.card.update).not.toHaveBeenCalled()
  })

  it('unblocks a card', async () => {
    prisma.card.findUnique.mockResolvedValue({ card_id: 'card-1', status: 'blocked' })
    prisma.card.update.mockResolvedValue({ card_id: 'card-1', status: 'active' })

    const result = await service.unblockCard({
      cardId: 'card-1',
      reason: 'customer_verified',
    })

    expect(result).toEqual({ card_id: 'card-1', status: 'active' })
    expect(prisma.card.update).toHaveBeenCalledWith({
      where: { card_id: 'card-1' },
      data: {
        status: 'active',
        unblock_reason: 'customer_verified',
      },
    })
  })

  it('gets cards by customer', async () => {
    prisma.card.findMany.mockResolvedValue([
      { card_id: 'card-1', customer_id: 'cust-1', status: 'active' },
      { card_id: 'card-2', customer_id: 'cust-1', status: 'blocked' },
    ])

    const result = await service.getCardsByCustomer('cust-1')

    expect(result).toHaveLength(2)
    expect(prisma.card.findMany).toHaveBeenCalledWith({
      where: { customer_id: 'cust-1' },
      orderBy: { created_at: 'desc' },
    })
  })

  it('fails when a card is not found', async () => {
    prisma.card.findUnique.mockResolvedValue(null)

    await expect(
      service.blockCard({
        cardId: 'missing-card',
        reason: 'customer_reported_lost',
      }),
    ).rejects.toThrow(/card not found/i)
  })
})
