import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { createAppointment, getBarberSlots, getRequest, rescheduleAppointment } from '../../api/requests.js'
import { PageHeader, FormField, EmptyState, Modal, SuccessModal, ErrorSummary } from '../../components/common/index.js'
import useApi from '../../hooks/useApi.js'
import useNow from '../../hooks/useNow.js'
import { fmt, money, ms, riyadhDate, riyadhTime } from '../../utils/format.js'
import { isFutureSlot, hoursFor } from '../../utils/booking.js'
import { canReschedule } from '../../utils/requestStatus.js'
import { toErrors, useServiceVendor } from './requestHelpers.js'

const BOOKING_WINDOW_DAYS = 30

/**
 * S07 · Barber booking (VIS05) — also the reschedule screen (?reschedule=APT-1003).
 * 30-minute slots inside the day's opening hours come from GET /api/requests/barber-slots; slots held
 * by Pending or Accepted bookings and past slots are disabled. The server checks the slot again on
 * submit and a unique index stops double booking (NFR05), so a lost race shows "That slot was just booked".
 */
export default function BarberBooking() {
  const vendorId = useParams().vendorId?.toLowerCase()
  const [params] = useSearchParams()
  const rescheduleId = params.get('reschedule')
  const now = useNow()

  const shop = useServiceVendor(vendorId, 'barber')
  const { vendor, problem } = shop
  // When rescheduling, the server only returns the appointment if it belongs to this visitor.
  const originalLoad = useApi((signal) => (rescheduleId ? getRequest(rescheduleId, signal) : Promise.resolve(null)), [rescheduleId])
  const original = originalLoad.data?.request ?? null
  const services = shop.offerings.filter((o) => !o.removed && o.available)

  const [pickedService, setServiceId] = useState('')
  const [pickedDate, setDate] = useState('')
  const [slot, setSlot] = useState('')
  const [step, setStep] = useState(null) // null | 'missing' | 'review'
  const [errors, setErrors] = useState({})
  const [done, setDone] = useState(null)
  const [busy, setBusy] = useState(false)

  // Until the visitor picks something: the original service, or the first one.
  const serviceId = pickedService || original?.serviceId || services.at(0)?.id || ''
  // Rescheduling opens on the day of the current appointment; a new booking opens on tomorrow.
  const date = pickedDate || (original ? riyadhDate(0, ms(original.slot)) : riyadhDate(1))
  const slotLoad = useApi((signal) => (vendor ? getBarberSlots(vendor.id, date, signal) : Promise.resolve(null)), [vendor?.id, date])

  if (shop.loading || originalLoad.loading) {
    return (
      <>
        <PageHeader id="S07" screenName="Barber booking" title="Book a barber appointment" />
        <p role="status">Loading booking…</p>
      </>
    )
  }

  const rescheduleProblem =
    rescheduleId &&
    (!original || original.type !== 'barber' || original.vendorId !== vendor?.id
      ? 'This appointment could not be found.'
      : !canReschedule(original, now)
        ? 'This appointment can no longer be rescheduled.'
        : '')
  const blocking = problem || rescheduleProblem
  if (!vendor || blocking) {
    return (
      <>
        <PageHeader id="S07" screenName="Barber booking" title="Book a barber appointment" />
        <EmptyState
          title={rescheduleId ? 'Rescheduling unavailable' : 'Booking unavailable'}
          message={blocking}
          action={
            <Link to={rescheduleId ? '/requests' : vendor ? `/vendors/${vendor.id}` : '/directory'} className="button primary">
              {rescheduleId ? 'Back to My Requests' : 'Back'}
            </Link>
          }
        />
      </>
    )
  }

  const service = services.find((s) => s.id === serviceId)
  const dayHours = hoursFor(vendor, date)
  const slots = (slotLoad.data?.slots ?? []).map((s) => ({
    value: s.slot,
    current: s.slot === original?.slot,
    past: !isFutureSlot(s.slot, now),
    // Held by another Pending/Accepted appointment (the server marks past slots unavailable too).
    taken: !s.available && s.slot !== original?.slot && isFutureSlot(s.slot, now),
  }))

  const pickDate = (value) => {
    setDate(value)
    setSlot('')
  }

  const review = () => {
    setErrors({})
    const chosen = slots.find((s) => s.value === slot)
    setStep(service && chosen && !chosen.taken && !chosen.past && !chosen.current ? 'review' : 'missing')
  }

  const submit = async () => {
    setBusy(true)
    try {
      const { request } = original
        ? await rescheduleAppointment(original.code, slot)
        : await createAppointment({ vendorId: vendor.id, serviceId, slot })
      setStep(null)
      setSlot('')
      setDone(request)
      if (original) originalLoad.reload()
    } catch (error) {
      setErrors(toErrors(error))
    } finally {
      setBusy(false)
      // Someone may have taken a slot meanwhile: show the current availability.
      slotLoad.reload()
    }
  }

  return (
    <>
      <PageHeader
        id="S07"
        screenName="Barber booking"
        title={original ? `Reschedule ${original.code}` : 'Book a barber appointment'}
        subtitle={`${vendor.name} · One 30-minute appointment per slot. Payment at the barbershop.`}
        actions={
          <Link to={original ? `/requests/${original.code}` : `/vendors/${vendor.id}`} className="button small">
            {original ? '← Request' : '← Business'}
          </Link>
        }
      />

      {original && (
        <div className="notice">
          Current appointment: {fmt(original.slot)}. Your current slot is released only if the new one is saved, and the
          booking goes back to Pending for the barber to confirm.
        </div>
      )}

      <div className="split">
        <section className="panel">
          <div className="formgrid">
            <FormField
              label="Service"
              as="select"
              value={serviceId}
              onChange={(e) => setServiceId(e.target.value)}
              disabled={Boolean(original)}
              help={original ? 'The service stays the same when rescheduling.' : undefined}
              options={services.map((s) => ({ value: s.id, label: `${s.name} · ${money(s.price)}` }))}
            />
            <FormField
              label="Date"
              type="date"
              value={date}
              min={riyadhDate(0, now)}
              max={riyadhDate(BOOKING_WINDOW_DAYS, now)}
              onChange={(e) => pickDate(e.target.value)}
            />
          </div>

          <h3>Choose an available slot</h3>
          <p className="tiny muted">Times are in Asia/Riyadh. Crossed-out slots are past or reserved.</p>
          {slotLoad.loading && !slotLoad.data ? (
            <p role="status">Loading slots…</p>
          ) : slotLoad.error ? (
            <div className="errorbox" role="alert">
              {slotLoad.error.message}{' '}
              <button type="button" className="small" onClick={slotLoad.reload}>
                Try again
              </button>
            </div>
          ) : !dayHours || dayHours.closed || slots.length === 0 ? (
            <EmptyState title="Closed on this day" message="Choose another date to see available slots." />
          ) : (
            <div className="slots" role="radiogroup" aria-label="Available time slots">
              {slots.map((s) => {
                const unavailable = s.taken || s.past || s.current
                return (
                  <button
                    key={s.value}
                    type="button"
                    role="radio"
                    aria-checked={slot === s.value}
                    className={`slot ${slot === s.value ? 'selected' : ''}`}
                    disabled={unavailable}
                    title={s.current ? 'Your current slot' : s.taken ? 'Reserved' : s.past ? 'Already passed' : undefined}
                    aria-label={`${riyadhTime(s.value)}${s.current ? ', your current slot' : s.taken ? ', reserved' : s.past ? ', passed' : ''}`}
                    onClick={() => setSlot(s.value)}
                  >
                    {riyadhTime(s.value)}
                  </button>
                )
              })}
            </div>
          )}
        </section>

        <section className="panel">
          <h2>Your booking</h2>
          <dl className="info">
            <dt>Service</dt>
            <dd>{service ? `${service.name} · ${money(service.price)}` : 'Choose a service'}</dd>
            <dt>Time</dt>
            <dd>{slot ? fmt(slot) : 'Choose a slot'}</dd>
          </dl>
          <div className="notice">
            Your slot is reserved while the vendor reviews your booking. Acceptance is shown under My Requests.
          </div>
          <button type="button" className="primary" onClick={review} style={{ width: '100%' }}>
            {original ? 'Review new time' : 'Review booking'}
          </button>
        </section>
      </div>

      <Modal
        open={step === 'missing'}
        title="Choose an available appointment"
        onClose={() => setStep(null)}
        actions={
          <button type="button" className="primary" onClick={() => setStep(null)}>
            Choose slot
          </button>
        }
      >
        <div className="errorbox" role="alert">
          Select an available service and a future slot. Reserved slots cannot be booked.
        </div>
      </Modal>

      <Modal
        open={step === 'review'}
        title={original ? 'Confirm reschedule' : 'Review appointment'}
        onClose={() => setStep(null)}
        actions={
          <>
            <button type="button" onClick={() => setStep(null)} disabled={busy}>
              Cancel
            </button>
            <button type="button" className="primary" onClick={submit} disabled={busy}>
              {busy ? 'Saving…' : original ? 'Confirm new time' : 'Submit booking'}
            </button>
          </>
        }
      >
        <ErrorSummary errors={errors} title="The booking was not saved:" />
        <dl className="info">
          <dt>Business</dt>
          <dd>{vendor.name}</dd>
          <dt>Service</dt>
          <dd>{service?.name}</dd>
          <dt>Time</dt>
          <dd>{slot && fmt(slot)}</dd>
          <dt>Price</dt>
          <dd>{service && money(service.price)} · Pay at the barbershop</dd>
        </dl>
        <div className="notice">
          {original
            ? 'Your old slot is released only if this change succeeds. The booking returns to Pending.'
            : 'The slot is reserved immediately and awaits vendor acceptance.'}
        </div>
      </Modal>

      <SuccessModal
        open={Boolean(done)}
        title={original ? 'Appointment rescheduled' : 'Appointment requested'}
        message={done && `${done.code} is Pending for ${fmt(done.slot)}. ${vendor.name} will accept or reject it.`}
        detailsTo={done && `/requests/${done.code}`}
        onClose={() => setDone(null)}
      />
    </>
  )
}
