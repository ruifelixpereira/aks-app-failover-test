import { Link } from 'react-router-dom'

export const NotFoundPage = () => (
  <article>
    <h2>Page not found</h2>
    <p className="muted">The route you requested does not exist in the customer portal.</p>
    <Link to="/" role="button">
      Back to dashboard
    </Link>
  </article>
)

export default NotFoundPage
