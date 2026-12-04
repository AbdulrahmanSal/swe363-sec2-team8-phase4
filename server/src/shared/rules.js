/**
 * The Phase 4 business rules, reused as-is by the server so the front end and the API
 * can never disagree (one source of truth). These files are plain JavaScript with no React.
 *
 * If a rule changes, change it in src/utils/ (front end) and both sides follow.
 * Note for deployment: the server must be deployed from the whole repository, not only server/.
 */
export {
  STATUS_SEQUENCE,
  FINAL_STATUSES,
  REQUEST_TYPE_LABELS,
  isFinal,
  nextStatus,
  statusGroup,
  canVisitorCancel,
  canReschedule,
  getActions,
  applyAction,
} from '../../../src/utils/requestStatus.js'
export { slotsFor, isSlotTaken, SLOT_MINUTES } from '../../../src/utils/booking.js'
export { DAYS, ms, riyadhDate, riyadhISO, fmt, stamp } from '../../../src/utils/format.js'
export { isBlank, isValidEmail, isValidPhone, passwordProblem } from '../../../src/utils/validation.js'
export { vendorUnavailableReason } from '../../../src/data/requestService.js'
