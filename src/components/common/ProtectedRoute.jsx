import { Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import { useData } from '../../context/DataContext.jsx'
import EmptyState from './EmptyState.jsx'
export default function ProtectedRoute({ role: allowed, clubOnly = false, children }) {
  const { user, role, loading, sessionError, retrySession } = useAuth()
  const { data } = useData()
  if (allowed !== 'public' && loading) return <p role="status">Restoring your session…</p>
  if (allowed !== 'public' && sessionError) {
    return <EmptyState title="Could not restore your session" message={sessionError.message} action={<button type="button" onClick={retrySession}>Try again</button>} />
  }
  const hasClubHistory = user && data.events.some(event => event.submittedBy === user.id)
  const permitted = allowed === 'public' || (allowed === 'authenticated' ? Boolean(user) : role === allowed)
  if (!permitted || (clubOnly && !user?.club && !hasClubHistory)) return <EmptyState title="Access restricted" message="Sign in with an account that has permission to view this page." action={<Link className="button primary" to="/login">Go to login</Link>} />
  return children
}
