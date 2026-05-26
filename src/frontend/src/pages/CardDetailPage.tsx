import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { blockCard, getCard, getCardLimits, getCardTransactions, unblockCard } from '@/api/cards'
import BlockCardDialog from '@/components/BlockCardDialog'
import TransactionList from '@/components/TransactionList'
import type { CardDetail, CardLimits, Pagination, TransactionRow } from '@/types/banking'
import { formatCurrency, toApiDate, titleCase } from '@/utils/format'

const initialPagination: Pagination = { page: 1, pageSize: 10, totalItems: 0, totalPages: 1 }

export const CardDetailPage = () => {
  const { cardId = '' } = useParams()
  const [card, setCard] = useState<CardDetail | null>(null)
  const [limits, setLimits] = useState<CardLimits | null>(null)
  const [transactions, setTransactions] = useState<TransactionRow[]>([])
  const [pagination, setPagination] = useState<Pagination>(initialPagination)
  const [page, setPage] = useState(1)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [dialogAction, setDialogAction] = useState<'block' | 'unblock'>('block')
  const [updating, setUpdating] = useState(false)

  const load = async () => {
    try {
      setLoading(true)
      const [cardResult, limitsResult, transactionResult] = await Promise.all([
        getCard(cardId),
        getCardLimits(cardId),
        getCardTransactions(cardId, {
          page,
          pageSize: 10,
          from: toApiDate(from),
          to: toApiDate(to, true),
        }),
      ])

      setCard(cardResult)
      setLimits(limitsResult)
      setTransactions(
        transactionResult.items.map((item) => ({
          id: item.transactionId,
          title: item.merchantName,
          subtitle: [item.description, item.reference].filter(Boolean).join(' · '),
          amount: item.amount,
          currency: item.currency,
          bookedAt: item.bookedAt,
          badge: `${titleCase(item.transactionType)} · ${titleCase(item.status)}`,
        })),
      )
      setPagination(transactionResult.pagination)
      setError('')
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load card details.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (cardId) {
      void load()
    }
  }, [cardId, page, from, to])

  const handleCardAction = async (reason: string) => {
    if (!card) {
      return
    }

    try {
      setUpdating(true)
      const updatedCard = dialogAction === 'block'
        ? await blockCard(card.cardId, { reason })
        : await unblockCard(card.cardId, { reason })
      setCard(updatedCard)
      setDialogOpen(false)
      setError('')
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : 'Unable to update card status.')
    } finally {
      setUpdating(false)
    }
  }

  if (loading) {
    return <p>Loading card details…</p>
  }

  if (!card) {
    return <p className="error-text">Card not found.</p>
  }

  return (
    <div className="stack-xl">
      <section className="section-header">
        <div>
          <p className="eyebrow">Card detail</p>
          <h2>{card.maskedPan}</h2>
          <p className="muted">{card.cardNetwork} · {titleCase(card.cardType)} · {titleCase(card.status)}</p>
        </div>
        <div className="actions-row">
          <Link to={`/accounts/${card.linkedAccountId}`} className="secondary" role="button">
            Linked account
          </Link>
          <button
            type="button"
            onClick={() => {
              setDialogAction(card.status.toLowerCase() === 'active' ? 'block' : 'unblock')
              setDialogOpen(true)
            }}
          >
            {card.status.toLowerCase() === 'active' ? 'Block card' : 'Unblock card'}
          </button>
        </div>
      </section>

      {error ? <p className="error-text">{error}</p> : null}

      <section className="card-grid compact-grid">
        <article>
          <h3>Daily spend limit</h3>
          <strong>{formatCurrency(limits?.dailySpendLimit ?? 0, limits?.currency ?? 'EUR')}</strong>
        </article>
        <article>
          <h3>Daily cash limit</h3>
          <strong>{formatCurrency(limits?.dailyWithdrawalLimit ?? 0, limits?.currency ?? 'EUR')}</strong>
        </article>
        <article>
          <h3>Monthly spend limit</h3>
          <strong>{formatCurrency(limits?.monthlySpendLimit ?? 0, limits?.currency ?? 'EUR')}</strong>
        </article>
      </section>

      <article>
        <div className="grid three-up align-end">
          <label>
            From date
            <input type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
          </label>
          <label>
            To date
            <input type="date" value={to} onChange={(event) => setTo(event.target.value)} />
          </label>
          <button type="button" className="secondary" onClick={() => { setFrom(''); setTo(''); setPage(1) }}>
            Clear filters
          </button>
        </div>
      </article>

      <TransactionList
        items={transactions}
        pagination={pagination}
        onPageChange={setPage}
        emptyMessage="No card transactions matched the selected filters."
      />

      <BlockCardDialog
        open={dialogOpen}
        action={dialogAction}
        card={card}
        submitting={updating}
        onClose={() => setDialogOpen(false)}
        onConfirm={handleCardAction}
      />
    </div>
  )
}

export default CardDetailPage
