import { randomUUID } from 'node:crypto'

export function createTransferService({ prisma }: { prisma: any }) {
  return {
    async transfer(input: {
      sourceAccountId: string
      destinationAccountId: string
      amount: number
      currency: string
      reference?: string
      expectedSourceRowVersion?: unknown
    }) {
      const amount = Number(input.amount)

      if (!Number.isFinite(amount) || amount <= 0) {
        throw new Error('Transfer amount must be greater than zero')
      }

      if (input.sourceAccountId === input.destinationAccountId) {
        throw new Error('Cannot transfer to the same account')
      }

      return prisma.$transaction(async (tx: any) => {
        const sourceAccount = await tx.account.findUnique({
          where: { account_id: input.sourceAccountId },
        })
        const destinationAccount = await tx.account.findUnique({
          where: { account_id: input.destinationAccountId },
        })

        if (!sourceAccount || !destinationAccount) {
          throw new Error('Account not found')
        }

        if (Number(sourceAccount.available_balance) < amount) {
          throw new Error('Insufficient funds')
        }

        const debitResult = await tx.account.updateMany({
          where: {
            account_id: input.sourceAccountId,
            ...(input.expectedSourceRowVersion
              ? { row_version: input.expectedSourceRowVersion }
              : {}),
          },
          data: {
            available_balance: Number(sourceAccount.available_balance) - amount,
          },
        })

        if (debitResult?.count === 0) {
          throw new Error('Optimistic locking conflict')
        }

        await tx.account.updateMany({
          where: { account_id: input.destinationAccountId },
          data: {
            available_balance: Number(destinationAccount.available_balance) + amount,
          },
        })

        const debitTransaction = await tx.transaction.create({
          data: {
            account_id: input.sourceAccountId,
            transaction_type: 'transfer_out',
            amount,
            currency: input.currency,
            reference: input.reference,
            counterparty_account_id: input.destinationAccountId,
          },
        })
        const creditTransaction = await tx.transaction.create({
          data: {
            account_id: input.destinationAccountId,
            transaction_type: 'transfer_in',
            amount,
            currency: input.currency,
            reference: input.reference,
            counterparty_account_id: input.sourceAccountId,
          },
        })

        return {
          sourceAccountId: input.sourceAccountId,
          destinationAccountId: input.destinationAccountId,
          amount,
          currency: input.currency,
          reference: input.reference,
          debitTransactionId:
            debitTransaction?.transaction_id ?? randomUUID(),
          creditTransactionId:
            creditTransaction?.transaction_id ?? randomUUID(),
        }
      })
    },
  }
}

export function createAccountService({ prisma }: { prisma: any }) {
  return {
    async getAccounts(customerId: string) {
      return prisma.account.findMany({
        where: { customer_id: customerId },
        orderBy: { created_at: 'desc' },
      })
    },

    async getBalance(accountId: string) {
      const account = await prisma.account.findUnique({
        where: { account_id: accountId },
      })

      if (!account) {
        throw new Error('Account not found')
      }

      return {
        accountId,
        currency: account.currency,
        availableBalance: account.available_balance,
        ledgerBalance: account.ledger_balance,
      }
    },
  }
}

export function createStatementService({
  prisma,
  cardsApiClient,
}: {
  prisma: any
  cardsApiClient: any
}) {
  return {
    async createStatement(input: {
      accountId: string
      from: string
      to: string
      includeCards?: boolean
      exportFormat: 'pdf' | 'csv'
    }) {
      const transactions = await prisma.transaction.findMany({
        where: {
          account_id: input.accountId,
          booked_at: {
            gte: input.from,
            lte: input.to,
          },
        },
        orderBy: { booked_at: 'desc' },
      })

      const warnings: string[] = []
      let cardTransactions: any[] = []

      if (input.includeCards) {
        try {
          cardTransactions = await cardsApiClient.getTransactionsByAccount({
            accountId: input.accountId,
            from: input.from,
            to: input.to,
          })
        } catch {
          warnings.push('Cards API unavailable')
        }
      }

      const statement = await prisma.statement.create({
        data: {
          account_id: input.accountId,
          from: input.from,
          to: input.to,
          include_cards: Boolean(input.includeCards),
          export_format: input.exportFormat,
          status: 'completed',
          warning_count: warnings.length,
        },
      })

      return {
        statementId: statement?.statement_id ?? randomUUID(),
        accountId: input.accountId,
        exportFormat: input.exportFormat,
        includeCards: Boolean(input.includeCards),
        transactions,
        cardTransactions,
        warnings,
        status: statement?.status ?? 'completed',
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
