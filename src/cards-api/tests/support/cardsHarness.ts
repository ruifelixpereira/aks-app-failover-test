import { randomUUID } from 'node:crypto'

export function createCardService({ prisma }: { prisma: any }) {
  return {
    async blockCard(input: { cardId: string; reason: string }) {
      const card = await prisma.card.findUnique({
        where: { card_id: input.cardId },
      })

      if (!card) {
        throw new Error('Card not found')
      }

      if (card.status === 'blocked') {
        throw new Error('Card is already blocked')
      }

      return prisma.card.update({
        where: { card_id: input.cardId },
        data: {
          status: 'blocked',
          block_reason: input.reason,
        },
      })
    },

    async unblockCard(input: { cardId: string; reason: string }) {
      const card = await prisma.card.findUnique({
        where: { card_id: input.cardId },
      })

      if (!card) {
        throw new Error('Card not found')
      }

      return prisma.card.update({
        where: { card_id: input.cardId },
        data: {
          status: 'active',
          unblock_reason: input.reason,
        },
      })
    },

    async getCardsByCustomer(customerId: string) {
      return prisma.card.findMany({
        where: { customer_id: customerId },
        orderBy: { created_at: 'desc' },
      })
    },
  }
}

export function createCardTransactionService({ prisma }: { prisma: any }) {
  return {
    async getTransactions(input: {
      cardId: string
      from?: string
      to?: string
      page?: number
      pageSize?: number
    }) {
      const page = input.page ?? 1
      const pageSize = input.pageSize ?? 20

      if (pageSize <= 0) {
        throw new Error('pageSize must be greater than zero')
      }

      if (page <= 0) {
        throw new Error('page must be greater than zero')
      }

      if (input.from && input.to && new Date(input.from) > new Date(input.to)) {
        throw new Error('Invalid date range')
      }

      const where = {
        card_id: input.cardId,
        ...(input.from || input.to
          ? {
              booked_at: {
                ...(input.from ? { gte: input.from } : {}),
                ...(input.to ? { lte: input.to } : {}),
              },
            }
          : {}),
      }

      const [items, total] = await Promise.all([
        prisma.cardTransaction.findMany({
          where,
          orderBy: { booked_at: 'desc' },
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        prisma.cardTransaction.count({ where }),
      ])

      return {
        page,
        pageSize,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / pageSize),
        hasNextPage: page * pageSize < total,
        items,
      }
    },
  }
}

export function correlationIdMiddleware(req: any, res: any, next: any) {
  const existingCorrelationId =
    req?.headers?.['x-correlation-id'] ?? req?.correlationId
  const correlationId = existingCorrelationId ?? randomUUID()

  req.headers = {
    ...(req.headers ?? {}),
    'x-correlation-id': correlationId,
  }
  req.correlationId = correlationId

  if (typeof res?.setHeader === 'function') {
    res.setHeader('x-correlation-id', correlationId)
  }

  next()
}
