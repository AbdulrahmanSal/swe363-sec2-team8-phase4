import { useState } from 'react'
import { Link } from 'react-router-dom'
import { getDashboard, setOpen } from '../../api/vendor.js'
import { useAuth } from '../../context/AuthContext.jsx'
import useApi from '../../hooks/useApi.js'
import RequestTable from './RequestTable.jsx'
import useToastMessage from './useToastMessage.js'
import { AccessRestricted, ConfirmDialog, EmptyState, LoadError, LoadingState, Metric, PageHeader, StatusBadge, Toast } from './VendorUi.jsx'
import './vendor.css'

/** S12 · Vendor dashboard (VEN01, VEN03). Counts, recent requests and the open/closed switch come from the API. */
export default function VendorDashboard() {
  const { role, ownVendor } = useAuth()

  if (role !== 'vendor' || !ownVendor) {
    return <AccessRestricted message="Sign in with a vendor representative account to open the business dashboard." />
  }
  return <Dashboard key={ownVendor.id} name={ownVendor.name} />
}

function Dashboard({ name }) {
  const { data, error, loading, reload } = useApi(getDashboard)
  const [confirming, setConfirming] = useState(false)
  const [toast, showToast] = useToastMessage()

  const header = (title) => (
    <PageHeader
      id="S12"
      screenName="Vendor dashboard"
      eyebrow="Business workspace"
      title={title}
      subtitle="Your business activity and shortcuts in one workspace."
    />
  )

  if (!data) {
    return (
      <section>
        {header(name)}
        {loading ? (
          <LoadingState message="Loading your dashboard…" />
        ) : (
          <LoadError title="Could not load your dashboard" error={error} retry={reload} />
        )}
      </section>
    )
  }

  const { vendor, counts, recent } = data
  const isOpen = vendor.isOpen

  // Throws on failure, so the confirmation dialog stays open and shows the server's message.
  async function toggleOpen() {
    await setOpen(!isOpen)
    reload()
    showToast(isOpen ? 'Business set to Closed. New orders are blocked.' : 'Business set to Open.')
  }

  return (
    <section>
      {header(vendor.name)}

      <div className="metrics">
        <Metric label="Pending requests" value={counts.pending} note="Needs your response" to="/vendor/requests?status=pending" />
        <Metric label="Active requests" value={counts.active} note="Accepted or in progress" to="/vendor/requests?status=active" />
        <Metric label="Completed" value={counts.completed} note="Finished requests" to="/vendor/requests?status=completed" />
      </div>

      <section className="panel vd-statuscard" aria-labelledby="business-status">
        <div className="panelhead">
          <h2 id="business-status">Business status</h2>
          <div className="row">
            <StatusBadge status={isOpen ? 'Open' : 'Closed'} />
            <button type="button" className="small" onClick={() => setConfirming(true)}>
              {isOpen ? 'Set Closed' : 'Set Open'}
            </button>
          </div>
        </div>
        <p className="muted">Closing blocks new restaurant orders. Existing requests remain available.</p>
        <nav className="row vd-shortcuts" aria-label="Business shortcuts">
          <Link className="button" to="/vendor/profile">
            Edit business profile
          </Link>
          <Link className="button" to="/vendor/offerings">
            Manage offerings
          </Link>
          <Link className="button" to="/vendor/offers">
            Manage offers
          </Link>
        </nav>
      </section>

      <section className="panel" aria-labelledby="recent-requests">
        <div className="panelhead">
          <h2 id="recent-requests">Recent requests</h2>
          <Link className="button small" to="/vendor/requests">
            View all
          </Link>
        </div>
        {recent.length ? (
          <RequestTable requests={recent} caption="Most recent requests" />
        ) : (
          <EmptyState title="No requests yet" message="New orders, appointments and pickups for your business will appear here." />
        )}
      </section>

      {confirming && (
        <ConfirmDialog
          title={isOpen ? 'Set business to Closed?' : 'Set business to Open?'}
          message={
            isOpen
              ? `${vendor.name} will stop accepting new orders and bookings. Existing requests are not changed.`
              : `${vendor.name} will accept new orders and bookings again.`
          }
          confirmLabel={isOpen ? 'Set Closed' : 'Set Open'}
          danger={isOpen}
          onConfirm={toggleOpen}
          onClose={() => setConfirming(false)}
        />
      )}
      <Toast message={toast} />
    </section>
  )
}
