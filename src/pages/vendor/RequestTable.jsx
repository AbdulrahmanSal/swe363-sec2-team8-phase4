import { Link } from 'react-router-dom'
import { fmt } from '../../utils/format.js'
import { StatusBadge } from './VendorUi.jsx'
import { REQUEST_TYPE_SHORT, requestDate } from './vendorUtils.js'

/**
 * Requests table for the vendor dashboard (S12) and Customer requests (S15).
 * Columns: request (number + type), customer, date / time, status, action.
 * Rows come from the requests API: `code` is the readable number (ORD-1001) and `visitor` the customer.
 * On phones it becomes stacked cards (vd-table in vendor.css).
 */
export default function RequestTable({ requests, caption }) {
  return (
    <div className="tablewrap vd-table">
      <table>
        <caption className="visuallyhidden">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Request</th>
            <th scope="col">Customer</th>
            <th scope="col">Date / time</th>
            <th scope="col">Status</th>
            <th scope="col">Action</th>
          </tr>
        </thead>
        <tbody>
          {requests.map((r) => {
            const number = r.code ?? r.id
            return (
              <tr key={r.id}>
                <td data-label="Request">
                  <span>
                    <span className="vd-cellmain">{number}</span>
                    <span className="vd-cellsub">{REQUEST_TYPE_SHORT[r.type]}</span>
                  </span>
                </td>
                <td data-label="Customer">{r.visitor?.name ?? 'Unknown customer'}</td>
                <td data-label="Date / time">{fmt(requestDate(r))}</td>
                <td data-label="Status">
                  <span>
                    <StatusBadge status={r.status} />
                  </span>
                </td>
                <td data-label="Action">
                  <span>
                    <Link className="button small" to={`/vendor/requests/${number}`} aria-label={`View details for ${number}`}>
                      View details
                    </Link>
                  </span>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
