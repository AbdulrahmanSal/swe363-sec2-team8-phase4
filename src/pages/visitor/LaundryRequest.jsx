import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { createLaundry } from '../../api/requests.js'
import { PageHeader, FormField, EmptyState, Modal, SuccessModal, ErrorSummary } from '../../components/common/index.js'
import useNow from '../../hooks/useNow.js'
import { fmt, money, dt, ms, toLocalInput, fromLocalInput } from '../../utils/format.js'
import { isBlank } from '../../utils/validation.js'
import { toErrors, useServiceVendor } from './requestHelpers.js'

const listedPrice = (o) => (o.price == null ? 'Price confirmed by vendor' : `Listed ${money(o.price)}`)

/**
 * S08 · Laundry pickup request (VIS06)
 * The preferred time is a wish, not a booking: the vendor confirms the real pickup time,
 * and the final price is agreed offline. Errors appear in a summary and beside each field.
 * The form checks the obvious mistakes before review; POST /api/requests/laundry checks everything again.
 */

/** Quick checks before the review dialog, with the same messages as the server. */
function formProblems({ serviceId, pickupLocation, preferredAt }, now) {
  const errors = {}
  if (!serviceId) errors.serviceId = 'Choose a laundry service.'
  if (isBlank(pickupLocation)) errors.pickupLocation = 'Enter the pickup location, for example a building and entrance.'
  if (!preferredAt) errors.preferredAt = 'Choose a preferred pickup date and time.'
  else if (!(ms(preferredAt) > now)) errors.preferredAt = 'The preferred time must be in the future.'
  return errors
}
export default function LaundryRequest() {
  const vendorId = useParams().vendorId?.toLowerCase()
  const now = useNow()

  const { vendor, offerings, loading, problem } = useServiceVendor(vendorId, 'laundry')
  const services = offerings.filter((o) => !o.removed && o.available)

  const [form, setForm] = useState(() => ({
    serviceId: '',
    preferred: toLocalInput(dt(1, '16:00')),
    pickupLocation: '',
    notes: '',
  }))
  const [errors, setErrors] = useState({})
  const [reviewing, setReviewing] = useState(false)
  const [done, setDone] = useState(null)
  const [busy, setBusy] = useState(false)

  if (loading) {
    return (
      <>
        <PageHeader id="S08" screenName="Laundry request" title="Request laundry pickup" />
        <p role="status">Loading services…</p>
      </>
    )
  }
  if (!vendor || problem) {
    return (
      <>
        <PageHeader id="S08" screenName="Laundry request" title="Request laundry pickup" />
        <EmptyState
          title="Laundry pickup unavailable"
          message={problem}
          action={
            <Link to={vendor ? `/vendors/${vendor.id}` : '/directory'} className="button primary">
              Back
            </Link>
          }
        />
      </>
    )
  }

  const set = (field) => (e) => {
    setForm((f) => ({ ...f, [field]: e.target.value }))
    setErrors((errs) => ({ ...errs, [field === 'preferred' ? 'preferredAt' : field]: undefined, form: undefined }))
  }
  // Until the visitor picks one, the first available service is selected.
  const serviceId = form.serviceId || services.at(0)?.id || ''
  const input = () => ({
    vendorId: vendor.id,
    serviceId,
    pickupLocation: form.pickupLocation,
    preferredAt: fromLocalInput(form.preferred),
    notes: form.notes,
  })
  const service = services.find((s) => s.id === serviceId)

  // Same rules as the final submit, run without saving, so the form can show errors first.
  const review = (e) => {
    e.preventDefault()
    const problems = formProblems(input(), now)
    if (Object.keys(problems).length) {
      setErrors(problems)
      return
    }
    setErrors({})
    setReviewing(true)
  }

  const submit = async () => {
    setBusy(true)
    try {
      const { request } = await createLaundry(input())
      setReviewing(false)
      setForm((f) => ({ ...f, pickupLocation: '', notes: '' }))
      setDone(request)
    } catch (error) {
      setErrors(toErrors(error))
      setReviewing(false)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader
        id="S08"
        screenName="Laundry request"
        title="Request laundry pickup"
        subtitle={`${vendor.name} · Submit your preference and wait for the vendor to confirm.`}
        actions={
          <Link to={`/vendors/${vendor.id}`} className="button small">
            ← Business
          </Link>
        }
      />

      <section className="panel" style={{ maxWidth: 760 }}>
        <div className="notice">
          Preferred pickup time is not guaranteed. Final pricing is confirmed by the vendor offline; payment happens offline.
        </div>
        <form onSubmit={review} noValidate>
          <ErrorSummary errors={errors} />
          <div className="formgrid">
            <FormField
              label="Laundry service"
              as="select"
              value={serviceId}
              onChange={set('serviceId')}
              error={errors.serviceId}
              options={services.map((s) => ({ value: s.id, label: `${s.name} · ${listedPrice(s)}` }))}
            />
            <FormField
              label="Preferred pickup date and time"
              type="datetime-local"
              value={form.preferred}
              min={toLocalInput(new Date(now).toISOString())}
              onChange={set('preferred')}
              error={errors.preferredAt}
              help="Asia/Riyadh time."
              required
            />
            <FormField
              className="full"
              label="Pickup location"
              value={form.pickupLocation}
              onChange={set('pickupLocation')}
              error={errors.pickupLocation}
              placeholder="Building and reception / room"
              maxLength={120}
              required
            />
            <FormField
              className="full"
              label="Optional notes"
              as="textarea"
              value={form.notes}
              onChange={set('notes')}
              error={errors.notes}
              help="For example how many bags, or where to call you."
              maxLength={300}
            />
          </div>
          <button type="submit" className="primary">
            Review request
          </button>
        </form>
      </section>

      <Modal
        open={reviewing}
        title="Review laundry pickup"
        onClose={() => setReviewing(false)}
        actions={
          <>
            <button type="button" onClick={() => setReviewing(false)} disabled={busy}>
              Cancel
            </button>
            <button type="button" className="primary" onClick={submit} disabled={busy}>
              {busy ? 'Submitting…' : 'Submit request'}
            </button>
          </>
        }
      >
        <dl className="info">
          <dt>Business</dt>
          <dd>{vendor.name}</dd>
          <dt>Service</dt>
          <dd>{service && `${service.name} · ${listedPrice(service)}`}</dd>
          <dt>Preferred time</dt>
          <dd>{fmt(fromLocalInput(form.preferred))}</dd>
          <dt>Pickup location</dt>
          <dd>{form.pickupLocation}</dd>
          <dt>Notes</dt>
          <dd className="preserve-lines">{form.notes || 'None'}</dd>
        </dl>
        <div className="notice">The vendor confirms the actual pickup time. You can cancel until the laundry is collected.</div>
      </Modal>

      <SuccessModal
        open={Boolean(done)}
        title="Pickup requested"
        message={done && `${done.code} is Pending. ${vendor.name} will confirm a pickup time.`}
        detailsTo={done && `/requests/${done.code}`}
        onClose={() => setDone(null)}
      />
    </>
  )
}
