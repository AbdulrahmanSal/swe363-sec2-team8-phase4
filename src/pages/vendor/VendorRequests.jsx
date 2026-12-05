import { useSearchParams } from 'react-router-dom'
import { listBusinessRequests } from '../../api/vendor.js'
import { useAuth } from '../../context/AuthContext.jsx'
import useApi from '../../hooks/useApi.js'
import RequestTable from './RequestTable.jsx'
import { AccessRestricted, EmptyState, FormField, LoadError, LoadingState, Metric, PageHeader } from './VendorUi.jsx'
import { REQUEST_TYPE_SHORT } from './vendorUtils.js'
import './vendor.css'

const STATUS_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'active', label: 'Active (accepted or in progress)' },
  { value: 'completed', label: 'Completed' },
  { value: 'Rejected', label: 'Rejected' },
  { value: 'Cancelled', label: 'Cancelled' },
]

/** The requests API filters by `group` (pending, active, completed) or by one exact `status`. */
const GROUPS = ['pending', 'active', 'completed']
function toQuery(type, status) {
  const query = { limit: 100 }
  if (type !== 'all') query.type = type
  if (GROUPS.includes(status)) query.group = status
  else if (status !== 'all') query.status = status
  return query
}

/**
 * S15 · Customer requests (VEN05). Filters live in the URL (?type=barber&status=pending) so S12's View links work.
 * The list and the counters come from GET /api/requests, which returns only this business's requests.
 */
export default function VendorRequests() {
  const { role, ownVendor } = useAuth()
  const [params, setParams] = useSearchParams()
  const type = params.get('type') || 'all'
  const status = params.get('status') || 'all'
  const isVendor = role === 'vendor' && Boolean(ownVendor)
  const result = useApi((signal) => (isVendor ? listBusinessRequests(toQuery(type, status), signal) : null), [isVendor, ownVendor?.id, type, status])

  if (!isVendor) {
    return <AccessRestricted message="Sign in with a vendor representative account to see customer requests." />
  }

  const shown = result.data?.requests ?? []
  const counts = result.data?.counts ?? { pending: 0, active: 0, completed: 0, closed: 0 }
  const anyRequests = Object.values(counts).some((n) => n > 0)

  // An exact status from a shared link (e.g. ?status=Preparing) still appears in the dropdown.
  const statusOptions = STATUS_OPTIONS.some((o) => o.value === status)
    ? STATUS_OPTIONS
    : [...STATUS_OPTIONS, { value: status, label: status }]

  function setFilter(name, value) {
    const next = new URLSearchParams(params)
    if (value === 'all') next.delete(name)
    else next.set(name, value)
    setParams(next, { replace: true })
  }

  return (
    <section>
      <PageHeader
        id="S15"
        screenName="Vendor requests"
        eyebrow="Business workspace"
        title="Customer requests"
        subtitle="Review requests and update progress for your assigned business."
      />

      <div className="metrics">
        <Metric label="Pending" value={counts.pending} note="Awaiting vendor response" />
        <Metric label="Active" value={counts.active} note="Accepted or in progress" />
        <Metric label="Completed" value={counts.completed} note="Finished requests" />
      </div>

      <section className="panel">
        <div className="filters">
          <FormField as="select" label="Request type" value={type} onChange={(e) => setFilter('type', e.target.value)}>
            <option value="all">All types</option>
            {Object.entries(REQUEST_TYPE_SHORT).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </FormField>
          <FormField as="select" label="Status" value={status} onChange={(e) => setFilter('status', e.target.value)}>
            {statusOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </FormField>
        </div>

        {result.loading ? (
          <LoadingState message="Loading requests…" />
        ) : result.error ? (
          <LoadError title="Could not load requests" error={result.error} retry={result.reload} />
        ) : (
          <>
            <p className="visuallyhidden" role="status">
              {shown.length} {shown.length === 1 ? 'request' : 'requests'} shown
            </p>
            {result.data.total > shown.length && (
              <p className="tiny muted">
                Showing the newest {shown.length} of {result.data.total} requests. Narrow the filters to find older ones.
              </p>
            )}
            {shown.length ? (
              <RequestTable requests={shown} caption={`Customer requests for ${ownVendor.name}`} />
            ) : anyRequests ? (
              <EmptyState
                title="No requests match these filters"
                message="Try another request type or status."
                action={
                  <button type="button" onClick={() => setParams({}, { replace: true })}>
                    Clear filters
                  </button>
                }
              />
            ) : (
              <EmptyState title="No customer requests yet" message="Orders, appointments and pickup requests for your business will appear here." />
            )}
          </>
        )}
      </section>
    </section>
  )
}
