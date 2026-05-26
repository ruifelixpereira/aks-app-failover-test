import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getCards } from '@/api/cards'
import type { CardSummary } from '@/types/banking'
import { titleCase } from '@/utils/format'

export const CardsPage = () => {
  const [cards, setCards] = useState<CardSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const load = async () => {
      try {
        setCards(await getCards())
        setError('')
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : 'Unable to load cards.')
      } finally {
        setLoading(false)
      }
    }

    void load()
  }, [])

  if (loading) {
    return <p>Loading cards…</p>
  }

  return (
    <div className="stack-xl">
      <section>
        <p className="eyebrow">Cards</p>
        <h2>Customer cards</h2>
        <p className="muted">Review linked accounts, card type, and current status.</p>
      </section>

      {error ? <p className="error-text">{error}</p> : null}

      <div className="table-wrapper">
        <table>
          <thead>
            <tr>
              <th>Card</th>
              <th>Network</th>
              <th>Type</th>
              <th>Status</th>
              <th>Linked account</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {cards.map((card) => (
              <tr key={card.cardId}>
                <td>{card.maskedPan}</td>
                <td>{card.cardNetwork}</td>
                <td>{titleCase(card.cardType)}</td>
                <td>{titleCase(card.status)}</td>
                <td>{card.linkedAccountId}</td>
                <td>
                  <Link to={`/cards/${card.cardId}`}>Details</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default CardsPage
