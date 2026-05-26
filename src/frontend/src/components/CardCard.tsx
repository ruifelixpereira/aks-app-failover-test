import { Link } from 'react-router-dom'
import type { CardSummary } from '@/types/banking'
import { titleCase } from '@/utils/format'

interface CardCardProps {
  card: CardSummary
}

export const CardCard = ({ card }: CardCardProps) => (
  <article className="summary-card card-card">
    <header>
      <p className="eyebrow">{card.cardNetwork}</p>
      <strong>{card.maskedPan}</strong>
    </header>
    <h3>{titleCase(card.cardType)}</h3>
    <p className="muted">Linked account: {card.linkedAccountId}</p>
    <footer className="summary-card-footer">
      <span className={`status-pill status-${card.status.toLowerCase()}`}>{titleCase(card.status)}</span>
      <Link to={`/cards/${card.cardId}`}>View card</Link>
    </footer>
  </article>
)

export default CardCard
