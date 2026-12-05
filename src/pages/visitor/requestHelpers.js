/**
 * Small helpers shared by the visitor service screens (S06–S11).
 */
import { ApiError } from '../../api/client.js'
import { getVendor } from '../../api/public.js'
import useApi from '../../hooks/useApi.js'
import { vendorUnavailableReason } from '../../data/requestService.js'

/** Short label used in request lists (S09, S15). */
export const SHORT_TYPE_LABEL = {
  restaurant: 'Pickup order',
  barber: 'Barber appointment',
  laundry: 'Laundry pickup',
}

/** The time that matters for a request: the appointment slot, the laundry pickup, or when the order was placed. */
export const requestTime = (r) => r.slot || r.confirmedAt || r.preferredAt || r.createdAt

/** Status filter options in the order a request moves through them. */
export const STATUS_OPTIONS = [
  'Pending',
  'Preparing',
  'Ready for pickup',
  'Accepted',
  'Scheduled',
  'Collected',
  'Cleaning',
  'Ready',
  'Completed',
  'Rejected',
  'Cancelled',
]

export const TYPE_OPTIONS = [
  { value: 'All', label: 'All types' },
  { value: 'restaurant', label: 'Restaurant' },
  { value: 'barber', label: 'Barber' },
  { value: 'laundry', label: 'Laundry' },
]

/** True when the API answered "this record does not exist (for you)". */
export const isNotFound = (error) => error?.status === 404 || error?.status === 400

/**
 * Turns an API error into the { field: message } shape the forms already use.
 * Field errors appear beside their inputs; anything else becomes the form message.
 */
export function toErrors(error) {
  if (error instanceof ApiError && error.fields) return error.fields
  return { form: error?.message ?? 'Something went wrong. Try again.' }
}

/**
 * Loads the business for a service screen (S06–S08) from the public API and explains why it
 * cannot be used, if it cannot. Same rules as Phase 4: active, open, and the right type.
 * @returns {{ vendor, offerings, loading, error, problem, reload }}
 */
export function useServiceVendor(vendorId, type) {
  const { data, loading, error, reload } = useApi((signal) => getVendor(vendorId, signal), [vendorId])
  const vendor = data?.vendor
  let problem = ''
  if (!loading) {
    if (error) problem = isNotFound(error) ? 'This business could not be found.' : error.message
    else if (vendor.type !== type) problem = `${vendor.name} does not offer this service.`
    else problem = vendorUnavailableReason(vendor)
  }
  return { vendor: error ? undefined : vendor, offerings: data?.offerings ?? [], loading, error, problem, reload }
}
