import { useState } from 'react'
import { Link } from 'react-router-dom'
import { listRequests } from '../../api/requests.js'
import { PageHeader, FormField, StatusBadge, DataTable, EmptyState } from '../../components/common/index.js'
import useApi from '../../hooks/useApi.js'
import { fmt } from '../../utils/format.js'
import PublicLoadError from '../public/PublicLoadError.jsx'
import { SHORT_TYPE_LABEL, STATUS_OPTIONS, TYPE_OPTIONS, requestTime } from './requestHelpers.js'

// Enough for a visitor's history; the API pages beyond this if it ever grows.
const LIMIT = 100

/**
 * S09 · My Requests (VIS07)
 * The signed-in visitor's own orders, appointments and laundry requests, newest first.
 * Only their own records are listed (NFR03): GET /api/requests returns nothing else for a visitor.
 * Filters combine type and status; the counters come from the API's `counts`.
 */
export default function MyRequests() {
  const { data, loading, error, reload } = useApi((signal) => listRequests({ limit: LIMIT }, signal), [])
  const [type, setType] = useState('All')
  const [status, setStatus] = useState('All')

  const own = data?.requests ?? [] // already newest first
  const shown = own.filter((r) => (type === 'All' || r.type === type) && (status === 'All' || r.status === status))
  const count = (group) => data?.counts?.[group] ?? 0

  const columns = [
    {
      key: 'code',
      label: 'Request',
      render: (r) => (
        <>
          <strong>{r.code}</strong>
          <div className="tiny muted">{SHORT_TYPE_LABEL[r.type]}</div>
        </>
      ),
    },
    { key: 'vendor', label: 'Business', render: (r) => r.vendor?.name ?? 'Unknown business' },
    { key: 'time', label: 'Date / time', render: (r) => fmt(requestTime(r)) },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'action',
      label: 'Action',
      render: (r) => (
        <Link to={`/requests/${r.code}`} className="button small" aria-label={`View details for ${r.code}`}>
          View details
        </Link>
      ),
    },
  ]

  return (
    <>
      <PageHeader id="S09" screenName="Visitor dashboard and requests" title="My Requests" subtitle="Track your pickup orders, appointments, and laundry requests." />

      <div className="metrics">
        <div className="metric">
          <span className="muted tiny">Pending</span>
          <strong>{count('pending')}</strong>
          <span className="tiny">Awaiting vendor response</span>
        </div>
        <div className="metric">
          <span className="muted tiny">Active</span>
          <strong>{count('active')}</strong>
          <span className="tiny">Accepted or in progress</span>
        </div>
        <div className="metric">
          <span className="muted tiny">Completed</span>
          <strong>{count('completed')}</strong>
          <span className="tiny">Finished requests</span>
        </div>
      </div>

      <section className="panel">
        {loading && !data ? (
          <p role="status">Loading your requests…</p>
        ) : error ? (
          <PublicLoadError title="Could not load your requests" error={error} retry={reload} />
        ) : own.length === 0 ? (
          <EmptyState
            title="No requests yet"
            message="Find a business to submit your first request."
            action={
              <Link to="/directory" className="button primary">
                Browse businesses
              </Link>
            }
          />
        ) : (
          <>
            <div className="filters">
              <FormField label="Request type" as="select" value={type} onChange={(e) => setType(e.target.value)} options={TYPE_OPTIONS} />
              <FormField label="Status" as="select" value={status} onChange={(e) => setStatus(e.target.value)} options={['All', ...STATUS_OPTIONS]} />
            </div>
            <p className="tiny muted" role="status">
              Showing {shown.length} of {own.length} requests
            </p>
            <DataTable
              columns={columns}
              rows={shown}
              caption="Your requests"
              emptyTitle="No matching requests"
              emptyMessage="Try another request type or status."
            />
          </>
        )}
      </section>
    </>
  )
}
