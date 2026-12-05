// Khaled's screens (S12–S16, S19) against a fake API: the real App, AuthContext and src/api/vendor.js /
// src/api/categories.js, with fetch answered by each test. Checks what is sent and how replies are shown.
import { render, screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { BrowserRouter } from 'react-router-dom'
import { expect, it, vi } from 'vitest'
import App from '../src/App.jsx'
import { ToastProvider } from '../src/components/common/Toast.jsx'
import { AuthProvider } from '../src/context/AuthContext.jsx'
import { DataProvider } from '../src/context/DataContext.jsx'
import { DAYS } from '../src/utils/format.js'

const business = {
  id: '6752a1f0c2a4b9e1d0a1b202', name: 'Campus Bites', type: 'restaurant', accountStatus: 'active', isOpen: true,
  categoryId: '6752a1f0c2a4b9e1d0a1b101', categoryName: 'Restaurants', description: 'Sandwiches for pickup.',
  location: 'Ground floor, Shop 12', email: 'bites@demo.test', phone: '0500000012',
  weeklyHours: DAYS.map((day) => ({ day, open: '10:00', close: '22:00', closed: false })),
}
const vendorUser = {
  id: '6752a1f0c2a4b9e1d0a1b301', name: 'Campus Bites Representative', email: 'v1@demo.test', role: 'vendor', club: '',
  vendorId: business.id, vendor: { id: business.id, name: business.name, type: business.type, accountStatus: 'active' },
}
const adminUser = { id: '6752a1f0c2a4b9e1d0a1b399', name: 'Mall Administrator', email: 'admin@demo.test', role: 'admin', club: '' }

const order = {
  id: '6752a1f0c2a4b9e1d0a1b401', code: 'ORD-1001', type: 'restaurant', status: 'Pending', createdAt: '2026-12-05T08:00:00.000Z',
  visitor: { id: '6752a1f0c2a4b9e1d0a1b211', name: 'Ahmed Al Omar' }, actions: [],
}

/** Renders the app at `path` signed in as `account`; `handle(url, request)` answers every other API call. */
function open(path, account, handle) {
  const calls = []
  localStorage.setItem('mallhub-token', `${account.role}-token`)
  window.history.replaceState({}, '', path)
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (href, request) => {
    const url = new URL(href)
    const body = request.body ? JSON.parse(request.body) : undefined
    calls.push({ method: request.method, path: url.pathname, query: Object.fromEntries(url.searchParams), body })
    if (url.pathname === '/api/auth/me') return Response.json({ user: account })
    if (url.pathname === `/api/vendors/${business.id}`) return Response.json({ vendor: business, offerings: [], offers: [] })
    const reply = await handle(url, { ...request, body })
    if (reply) return reply
    throw new Error(`Unexpected API call: ${request.method} ${url.pathname}`)
  })
  render(<BrowserRouter><DataProvider><AuthProvider><ToastProvider><App /></ToastProvider></AuthProvider></DataProvider></BrowserRouter>)
  return calls
}

const fieldError = (text) => screen.findByText(text, { selector: '.field-error' })

it('S12 shows the dashboard counters and closes the business through the API', async () => {
  const user = userEvent.setup()
  let isOpen = true
  const calls = open('/vendor', vendorUser, (url, request) => {
    if (url.pathname === '/api/vendor/dashboard') {
      return Response.json({ vendor: { ...business, isOpen }, counts: { pending: 1, active: 2, completed: 3, closed: 0 }, recent: [order] })
    }
    if (url.pathname === '/api/vendor/status' && request.method === 'PATCH') {
      isOpen = request.body.isOpen
      return Response.json({ vendor: { ...business, isOpen } })
    }
  })

  expect((await screen.findByText('Pending requests')).parentElement.querySelector('strong').textContent).toBe('1')
  expect(screen.getByRole('heading', { name: 'Campus Bites' })).toBeTruthy()
  expect(screen.getByText('Completed').parentElement.querySelector('strong').textContent).toBe('3')
  const row = screen.getByText('ORD-1001').closest('tr')
  expect(within(row).getByText('Ahmed Al Omar')).toBeTruthy()
  expect(within(row).getByRole('link', { name: 'View details for ORD-1001' }).getAttribute('href')).toBe('/vendor/requests/ORD-1001')

  await user.click(screen.getByRole('button', { name: 'Set Closed' }))
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Set Closed' }))
  await screen.findByRole('button', { name: 'Set Open' })
  expect(calls).toContainEqual({ method: 'PATCH', path: '/api/vendor/status', query: {}, body: { isOpen: false } })
})

it('S12 offers a retry when the dashboard cannot be loaded', async () => {
  const user = userEvent.setup()
  let attempts = 0
  open('/vendor', vendorUser, (url) => {
    if (url.pathname !== '/api/vendor/dashboard') return
    if (++attempts === 1) return Response.json({ error: { code: 'INTERNAL_ERROR', message: 'Server is busy.' } }, { status: 500 })
    return Response.json({ vendor: business, counts: { pending: 0, active: 0, completed: 0, closed: 0 }, recent: [] })
  })
  await screen.findByRole('heading', { name: 'Could not load your dashboard' })
  expect(screen.getByText('Server is busy.')).toBeTruthy()
  await user.click(screen.getByRole('button', { name: 'Try again' }))
  await screen.findByRole('heading', { name: 'No requests yet' })
})

it('S15 turns the status filter into the requests API group and type', async () => {
  const user = userEvent.setup()
  const calls = open('/vendor/requests?status=pending', vendorUser, (url) => {
    if (url.pathname === '/api/requests') {
      return Response.json({ requests: [order], page: 1, limit: 100, total: 1, counts: { pending: 1, active: 0, completed: 0, closed: 0 } })
    }
  })
  await screen.findByText('ORD-1001')
  expect(calls.find((c) => c.path === '/api/requests').query).toEqual({ group: 'pending', limit: '100' })

  await user.selectOptions(screen.getByLabelText('Request type'), 'barber')
  await user.selectOptions(screen.getByLabelText('Status'), 'Rejected')
  await waitFor(() => expect(calls.at(-1).query).toEqual({ type: 'barber', status: 'Rejected', limit: '100' }))
})

it('S13 loads the profile and shows the server field errors beside the hours', async () => {
  const user = userEvent.setup()
  const calls = open('/vendor/profile', vendorUser, (url, request) => {
    if (url.pathname !== '/api/vendor/profile') return
    if (request.method === 'GET') return Response.json({ vendor: business })
    return Response.json(
      { error: { code: 'VALIDATION_ERROR', message: 'Some fields are missing or not valid.', fields: { 'hours-1': 'Row 2 must be Monday (Sunday first).' } } },
      { status: 400 },
    )
  })

  const name = await screen.findByLabelText('Business name')
  expect(screen.getByDisplayValue('Restaurants')).toBeTruthy()
  await user.clear(name)
  await user.type(name, 'Campus Bites Express')
  await user.click(screen.getByRole('button', { name: 'Save business profile' }))

  await fieldError('Row 2 must be Monday (Sunday first).')
  const sent = calls.find((c) => c.method === 'PATCH').body
  expect(sent).toMatchObject({ name: 'Campus Bites Express', phone: '0500000012' })
  expect(sent).not.toHaveProperty('categoryId')
  expect(sent.weeklyHours).toHaveLength(7)
})

it('S14 toggles availability, removes an offering and shows a server price error in the form', async () => {
  const user = userEvent.setup()
  let offerings = [
    { id: 'o1', name: 'Chicken sandwich', description: 'Grilled.', price: 15, available: true, removed: false },
    { id: 'o2', name: 'Veggie wrap', description: 'Hummus.', price: 12, available: true, removed: false },
  ]
  const calls = open('/vendor/offerings', vendorUser, (url, request) => {
    if (url.pathname === '/api/vendor/offerings') {
      if (request.method === 'GET') return Response.json({ offerings })
      return Response.json(
        { error: { code: 'VALIDATION_ERROR', message: 'Some fields are missing or not valid.', fields: { price: 'Price is required for this business type.' } } },
        { status: 400 },
      )
    }
    const id = url.pathname.split('/').at(-1)
    if (request.method === 'PATCH') {
      offerings = offerings.map((o) => (o.id === id ? { ...o, ...request.body } : o))
      return Response.json({ offering: offerings.find((o) => o.id === id) })
    }
    if (request.method === 'DELETE') {
      offerings = offerings.filter((o) => o.id !== id)
      return Response.json({ offering: { id, removed: true } })
    }
  })

  await user.click(await screen.findByRole('button', { name: 'Mark unavailable: Chicken sandwich' }))
  await screen.findByRole('button', { name: 'Make available: Chicken sandwich' })
  expect(calls).toContainEqual({ method: 'PATCH', path: '/api/vendor/offerings/o1', query: {}, body: { available: false } })

  await user.click(screen.getByRole('button', { name: 'Remove Veggie wrap' }))
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Remove' }))
  await waitFor(() => expect(screen.queryByText('Veggie wrap')).toBeNull())

  await user.click(screen.getAllByRole('button', { name: 'Add offering' })[0])
  const form = within(screen.getByRole('dialog'))
  await user.type(form.getByLabelText('Offering name'), 'Mint tea')
  await user.type(form.getByLabelText('Description'), 'Hot tea.')
  await user.type(form.getByLabelText('Listed price in SAR', { exact: false }), '0')
  await user.click(form.getByRole('button', { name: 'Save offering' }))
  await fieldError('Price is required for this business type.')
  expect(calls.at(-1).body).toEqual({ name: 'Mint tea', description: 'Hot tea.', price: 0, available: true })
})

it('S16 shows the state from the server, hides actions on removed offers and shows date errors', async () => {
  const user = userEvent.setup()
  const offers = [
    { id: 'f1', title: 'Sandwich deal', description: 'Combo.', startAt: '2026-12-04T15:00:00.000Z', endAt: '2026-12-12T15:00:00.000Z', state: 'active', removed: false, removedReason: '' },
    { id: 'f2', title: 'Old promo', description: 'Gone.', startAt: '2026-11-01T15:00:00.000Z', endAt: '2026-11-03T15:00:00.000Z', state: 'removed', removed: true, removedReason: 'The advertised details were incomplete.' },
  ]
  open('/vendor/offers', vendorUser, (url, request) => {
    if (url.pathname !== '/api/vendor/offers') return
    if (request.method === 'GET') return Response.json({ offers })
    return Response.json(
      { error: { code: 'VALIDATION_ERROR', message: 'Some fields are missing or not valid.', fields: { endAt: 'The end time must be in the future.' } } },
      { status: 400 },
    )
  })

  const removed = (await screen.findByText('Old promo')).closest('tr')
  expect(within(removed).getByText('Removed')).toBeTruthy()
  expect(within(removed).getByText('Removal reason: The advertised details were incomplete.')).toBeTruthy()
  expect(within(removed).queryByRole('button')).toBeNull()
  expect(within(screen.getByText('Sandwich deal').closest('tr')).getByText('Active')).toBeTruthy()

  await user.click(screen.getByRole('button', { name: 'New offer' }))
  const form = within(screen.getByRole('dialog'))
  await user.type(form.getByLabelText('Offer title'), 'Weekend combo')
  await user.type(form.getByLabelText('Description'), 'Two for one.')
  await user.click(form.getByRole('button', { name: 'Save offer' }))
  await fieldError('The end time must be in the future.')
})

it('S19 lists categories with vendor counts, shows a duplicate from the server and blocks removing one in use', async () => {
  const user = userEvent.setup()
  const calls = open('/admin/categories', adminUser, (url, request) => {
    if (url.pathname !== '/api/admin/categories') return
    if (request.method === 'GET') {
      return Response.json({ categories: [{ id: 'c1', name: 'Restaurants', vendorCount: 4 }, { id: 'c4', name: 'Stores', vendorCount: 0 }] })
    }
    const message = 'A category with this name already exists.'
    return Response.json({ error: { code: 'CONFLICT', message, fields: { name: message } } }, { status: 409 })
  })

  const row = (await screen.findByText('Restaurants')).closest('tr')
  expect(within(row).getByText('4')).toBeTruthy()

  await user.click(screen.getByRole('button', { name: 'Add category' }))
  const form = within(screen.getByRole('dialog'))
  await user.type(form.getByLabelText('Category name'), 'Books')
  await user.click(form.getByRole('button', { name: 'Save category' }))
  await fieldError('A category with this name already exists.')
  expect(calls.at(-1)).toEqual({ method: 'POST', path: '/api/admin/categories', query: {}, body: { name: 'Books' } })
  await user.click(form.getByRole('button', { name: 'Cancel' }))

  await user.click(screen.getByRole('button', { name: 'Remove Restaurants' }))
  expect(await screen.findByText(/Restaurants cannot be removed while 4/)).toBeTruthy()
  expect(calls.some((c) => c.method === 'DELETE')).toBe(false)
})
