import type { Pagination, TransactionRow } from '@/types/banking'
import { formatCurrency, formatDateTime } from '@/utils/format'

interface TransactionListProps {
  items: TransactionRow[]
  pagination: Pagination
  onPageChange: (page: number) => void
  emptyMessage: string
}

export const TransactionList = ({ items, pagination, onPageChange, emptyMessage }: TransactionListProps) => (
  <section>
    <div className="section-header">
      <div>
        <h2>Transactions</h2>
        <p className="muted">Page {pagination.page} of {pagination.totalPages}</p>
      </div>
      <div className="actions-row">
        <button type="button" className="secondary" onClick={() => onPageChange(pagination.page - 1)} disabled={pagination.page <= 1}>
          Previous
        </button>
        <button
          type="button"
          className="secondary"
          onClick={() => onPageChange(pagination.page + 1)}
          disabled={pagination.page >= pagination.totalPages}
        >
          Next
        </button>
      </div>
    </div>

    {items.length === 0 ? (
      <article>
        <p className="muted">{emptyMessage}</p>
      </article>
    ) : (
      <div className="table-wrapper">
        <table>
          <thead>
            <tr>
              <th>Reference</th>
              <th>Booked at</th>
              <th>Type</th>
              <th className="amount-column">Amount</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <td>
                  <strong>{item.title}</strong>
                  {item.subtitle ? <div className="muted small-text">{item.subtitle}</div> : null}
                </td>
                <td>{formatDateTime(item.bookedAt)}</td>
                <td>{item.badge ?? 'Activity'}</td>
                <td className={`amount-column ${item.amount < 0 ? 'negative' : 'positive'}`}>
                  {formatCurrency(item.amount, item.currency)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )}
  </section>
)

export default TransactionList
