import { render, screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { BrowserRouter } from 'react-router-dom'
import { describe, it, expect, vi } from 'vitest'
import App from '../src/App.jsx'
import { DataProvider } from '../src/context/DataContext.jsx'
import { AuthProvider } from '../src/context/AuthContext.jsx'
import { ToastProvider } from '../src/components/common/Toast.jsx'
import { createSeedData } from '../src/data/mockData.js'
import { getFeedItems, isActiveOffer } from '../src/utils/publicContent.js'
import { placeOrder, bookAppointment, rescheduleAppointment, requestLaundry, changeRequestStatus } from '../src/data/requestService.js'
import { submitClubEvent } from '../src/data/clubService.js'

const saved = () => JSON.parse(localStorage.getItem('mallhub-demo'))
// Emulate the HTTP boundary while the teammate-owned screens still use the Phase 4 store.
function mockApi(url, request) {
  const { pathname, searchParams } = new URL(url)
  const data = saved() ?? createSeedData()
  if (pathname === '/api/auth/me') {
    const id = request.headers.Authorization?.split(' ')[1]
    const record = data.users.find((account) => account.id === id)
    if (!record) return Promise.resolve(Response.json({ error: { message: 'Log in to continue.' } }, { status: 401 }))
    const user = { ...record }
    delete user.password
    user.vendor = data.vendors.find((vendor) => vendor.id === user.vendorId)
    return Promise.resolve(Response.json({ user }))
  }
  if (pathname.startsWith('/api/admin/')) {
    const path = pathname.slice('/api/admin'.length)
    if (request.method === 'PATCH' && /^\/events\/[^/]+(\/review)?$/.test(path)) {
      const [, , id, action] = path.split('/')
      const changes = JSON.parse(request.body)
      data.events = data.events.map(event => event.id !== id ? event : {
        ...event,
        ...(action === 'review' ? { status: changes.decision === 'approve' ? 'approved' : 'rejected' } : changes),
      })
      localStorage.setItem('mallhub-demo', JSON.stringify(data))
      return Promise.resolve(Response.json({ event: data.events.find(event => event.id === id) }))
    }
    const payloads = {
      '/dashboard': { vendorCounts: {}, pendingEvents: 1, requests: { total: data.requests.length, byType: {}, byTypeAndStatus: {} }, activity: data.activity },
      '/vendors': { vendors: data.vendors, categories: data.categories }, '/visitors': { visitors: data.users },
      '/announcements': { announcements: data.announcements }, '/matches': { matches: data.matches },
      '/events': { events: data.events }, '/offers': { offers: data.offers },
    }
    if (Object.hasOwn(payloads, path)) return Promise.resolve(Response.json(payloads[path]))
  }
  if (pathname.startsWith('/api/vendors/')) {
    const id = pathname.split('/').at(-1)
    const vendor = data.vendors.find((record) => record.id === id)
    const offerings = data.offerings.filter((record) => record.vendorId === id && !record.removed)
    const offers = data.offers.filter((record) => record.vendorId === id && isActiveOffer(record))
    return Promise.resolve(Response.json({ vendor, offerings, offers }))
  }
  // Khaled's vendor screens (S14) call /api/vendor; served from the same saved demo data.
  if (pathname.startsWith('/api/vendor/offerings')) {
    const vendorId = data.users.find((account) => account.id === request.headers.Authorization?.split(' ')[1])?.vendorId
    const offeringId = pathname.split('/')[4]
    if (!offeringId) {
      const offerings = data.offerings.filter((record) => record.vendorId === vendorId && !record.removed)
      return Promise.resolve(Response.json({ offerings }))
    }
    const changes = JSON.parse(request.body ?? '{}')
    data.offerings = data.offerings.map((record) => (record.id === offeringId && record.vendorId === vendorId ? { ...record, ...changes } : record))
    localStorage.setItem('mallhub-demo', JSON.stringify(data))
    return Promise.resolve(Response.json({ offering: data.offerings.find((record) => record.id === offeringId) }))
  }
  if (pathname === '/api/feed') {
    const kind = searchParams.get('kind')
    const items = getFeedItems(data)
      .map((item) => ({
        ...item,
        kind: item.kind === 'Club events' ? 'events' : item.kind.toLowerCase(),
      }))
      .filter((item) => kind === 'all' || item.kind === kind)
    return Promise.resolve(Response.json({ items }))
  }
  const answer = requestsAndEvents(pathname, request, data)
  if (answer) return Promise.resolve(answer)
  throw new Error(`Unexpected API call: ${pathname}`)
}

// The visitor screens (S06–S11) use /api/requests and /api/events. Here the Phase 4 rule functions
// play the server, on the same saved demo data the teammate-owned screens still read.
const store = (data) => localStorage.setItem('mallhub-demo', JSON.stringify(data))
const failed = (errors, status = 422) =>
  Response.json({ error: { code: 'RULE_VIOLATION', message: errors.form ?? 'Some fields are missing or not valid.', fields: errors } }, { status })
const notFound = () => Response.json({ error: { code: 'NOT_FOUND', message: 'This request could not be found.' } }, { status: 404 })
function asApiRequest(record, data) {
  const vendor = data.vendors.find((v) => v.id === record.vendorId)
  const visitor = data.users.find((u) => u.id === record.visitorId)
  return {
    ...record,
    code: record.id,
    items: record.items?.map(({ id, ...item }) => ({ ...item, offeringId: id })),
    vendor: vendor && { id: vendor.id, name: vendor.name, type: vendor.type, location: vendor.location },
    visitor: visitor && { id: visitor.id, name: visitor.name },
  }
}
function respond(result, data, status = 200) {
  if (!result.ok) return failed(result.errors)
  store(result.data)
  return Response.json({ request: asApiRequest(result.request, result.data) }, { status })
}
function requestsAndEvents(pathname, request, data) {
  const user = data.users.find((account) => account.id === request.headers?.Authorization?.split(' ')[1])
  const body = request.body ? JSON.parse(request.body) : {}
  const method = request.method ?? 'GET'
  const visible = (r) => r && (user?.role === 'vendor' ? r.vendorId === user.vendorId : r.visitorId === user?.id)

  if (pathname === '/api/requests' && method === 'GET') {
    const requests = data.requests.filter(visible).map((r) => asApiRequest(r, data))
    return Response.json({ requests, page: 1, limit: 100, total: requests.length, counts: {} })
  }
  if (pathname === '/api/requests/orders') {
    const cart = Object.fromEntries(body.items.map((i) => [i.offeringId, i.qty]))
    return respond(placeOrder(data, { user, vendorId: body.vendorId, cart }), data, 201)
  }
  if (pathname === '/api/requests/appointments') return respond(bookAppointment(data, { user, ...body }), data, 201)
  if (pathname === '/api/requests/laundry') return respond(requestLaundry(data, { user, ...body }), data, 201)
  const match = pathname.match(/^\/api\/requests\/([^/]+)(\/status|\/reschedule)?$/)
  if (match) {
    const record = data.requests.find((r) => r.id === match[1].toUpperCase())
    if (!visible(record)) return notFound()
    if (match[2] === '/status') return respond(changeRequestStatus(data, { user, requestId: record.id, ...body }), data)
    if (match[2] === '/reschedule') return respond(rescheduleAppointment(data, { user, requestId: record.id, slot: body.slot }), data)
    return Response.json({ request: asApiRequest(record, data) })
  }
  if (pathname === '/api/events/mine') {
    return Response.json({ events: data.events.filter((e) => e.submittedBy === user?.id) })
  }
  if (pathname === '/api/events' && method === 'POST') {
    const result = submitClubEvent(data, { user, ...body })
    if (!result.ok) return failed(result.errors, 400)
    store(result.data)
    return Response.json({ event: result.request }, { status: 201 })
  }
  return null
}

function open(path, userId) {
  vi.spyOn(globalThis, 'fetch').mockImplementation(mockApi)
  if (userId) localStorage.setItem('mallhub-token', userId)
  else localStorage.removeItem('mallhub-token')
  window.history.replaceState({}, '', path)
  return render(<BrowserRouter><DataProvider><AuthProvider><ToastProvider><App /></ToastProvider></AuthProvider></DataProvider></BrowserRouter>)
}
const click = async (user, name, scope = screen) => user.click(await scope.findByRole('button', { name, exact: true }))

// These use the actual App, DataContext, AuthContext and admin adapter together.
// The earlier admin tests exercise a separate harness; this suite checks the merged application.
describe('combined app workflows', () => {
  it('carries a restaurant order through vendor progress and back to the visitor', async () => {
    const user = userEvent.setup()
    let app = open('/vendors/v1/order', 'u1')
    await click(user, 'Add one Chicken sandwich')
    await click(user, 'Review order')
    await click(user, 'Submit order', within(screen.getByRole('dialog')))
    await screen.findByRole('heading', { name: 'Order submitted' })
    const order = saved().requests.find(item => item.id === 'ORD-1008')
    expect(order.total).toBe(15)
    expect(order.visitorId).toBe('u1')
    app.unmount()
    app = open(`/vendor/requests/${order.id}`, 'user-v1')
    for (const [label, status] of [['Accept request', 'Preparing'], ['Mark Ready for pickup', 'Ready for pickup'], ['Mark Completed', 'Completed']]) {
      await click(user, label)
      await click(user, label, within(screen.getByRole('dialog')))
      await waitFor(() => expect(saved().requests.find(item => item.id === order.id).status).toBe(status))
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    }
    expect(saved().requests.find(item => item.id === order.id).history).toHaveLength(4)
    app.unmount()
    open(`/requests/${order.id}`, 'u1')
    expect(await screen.findByText('This request is closed and can no longer change.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Cancel request' })).toBeNull()
  })

  it('keeps vendor offering changes visible publicly without rewriting old orders', async () => {
    const user = userEvent.setup()
    const app = open('/vendor/offerings', 'user-v1')
    await click(user, 'Edit Chicken sandwich')
    const dialog = within(screen.getByRole('dialog'))
    await user.clear(dialog.getByLabelText('Listed price in SAR', { exact: false }))
    await user.type(dialog.getByLabelText('Listed price in SAR', { exact: false }), '19')
    await click(user, 'Save offering', dialog)
    await waitFor(() => expect(saved().offerings.find(item => item.id === 'o1').price).toBe(19))
    expect(saved().requests.find(item => item.id === 'ORD-1001').items[0].price).toBe(15)
    app.unmount()
    open('/vendors/v1', null)
    expect(await screen.findByText('SAR 19.00')).toBeTruthy()
  })

  it('shows an admin-approved club submission in the feed through the mocked API', async () => {
    const user = userEvent.setup()
    let app = open('/club-events', 'u2')
    await click(user, 'New submission')
    const form = within(screen.getByRole('dialog'))
    await user.type(form.getByLabelText('Event title', { exact: false }), 'Resubmission meetup')
    await user.type(form.getByLabelText('Description', { exact: false }), 'A new campus event for integration testing.')
    await user.type(form.getByLabelText('Location', { exact: false }), 'Mall central area')
    await click(user, 'Submit for review', form)
    await waitFor(() => expect(saved().events.find(item => item.title === 'Resubmission meetup')?.status).toBe('pending'))
    const event = saved().events.find(item => item.title === 'Resubmission meetup')
    app.unmount()
    // The visitor screen still uses the Phase 4 store; the mock HTTP endpoints share it.
    app = open('/admin/events', 'a1')
    const row = (await screen.findByText('Resubmission meetup')).closest('tr')
    await click(user, 'Review / Edit', within(row))
    await click(user, 'Approve event', within(screen.getByRole('dialog')))
    await waitFor(() => expect(saved().events.find(item => item.id === event.id).status).toBe('approved'))
    app.unmount()
    open('/', null)
    expect(await screen.findByRole('heading', { name: 'Resubmission meetup' })).toBeTruthy()
  })

  it('rejects access to another visitor request and prevents vendor access to admin pages', async () => {
    const app = open('/requests/ORD-1002', 'u1')
    expect(await screen.findByRole('heading', { name: 'Request not found' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Cancel request' })).toBeNull()
    app.unmount()
    open('/admin/vendors', 'user-v1')
    expect(await screen.findByRole('heading', { name: 'Access restricted' })).toBeTruthy()
  })

  it('requires a future confirmed laundry pickup time and saves it for the visitor', async () => {
    const user = userEvent.setup()
    const app = open('/vendor/requests/LAU-1005', 'user-v4')
    await click(user, 'Accept request')
    const dialog = within(screen.getByRole('dialog'))
    const input = dialog.getByLabelText('Confirmed pickup date and time', { exact: false })
    await user.clear(input)
    await click(user, 'Accept and schedule', dialog)
    await screen.findByText('Choose the confirmed pickup time.')
    expect(saved().requests.find(item => item.id === 'LAU-1005').status).toBe('Pending')
    // Native datetime-local values need no keyboard formatting in different browsers.
    const { fireEvent } = await import('@testing-library/react')
    const future = new Date(Date.now() + 86400000 + 3 * 3600000).toISOString().slice(0, 16)
    fireEvent.change(input, { target: { value: future } })
    await click(user, 'Accept and schedule', dialog)
    await waitFor(() => expect(saved().requests.find(item => item.id === 'LAU-1005').status).toBe('Scheduled'))
    expect(saved().requests.find(item => item.id === 'LAU-1005').confirmedAt).toBeTruthy()
    app.unmount()
    open('/requests/LAU-1005', 'u2')
    await screen.findByRole('heading', { name: /LAU-1005/ })
    expect(screen.queryByText('Awaiting vendor confirmation')).toBeNull()
  })
})
