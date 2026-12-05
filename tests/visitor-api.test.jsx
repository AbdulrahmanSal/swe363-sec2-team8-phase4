// Visitor screens S06–S11 against a mocked API (the real server is tested in server/tests).
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { BrowserRouter } from 'react-router-dom'
import { expect, it, vi } from 'vitest'
import App from '../src/App.jsx'
import { ToastProvider } from '../src/components/common/Toast.jsx'
import { AuthProvider } from '../src/context/AuthContext.jsx'
import { DataProvider } from '../src/context/DataContext.jsx'
import { riyadhDate, riyadhISO } from '../src/utils/format.js'

const visitor = { id: '6752a1f0c2a4b9e1d0a1b211', name: 'Ahmed Al Omar', email: 'visitor@demo.test', role: 'visitor', club: '' }
const barber = {
  id: '6752a1f0c2a4b9e1d0a1b2c7', name: 'Campus Barber', type: 'barber', isOpen: true, accountStatus: 'active',
  location: 'First floor', categoryName: 'Barbershops',
  weeklyHours: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((day) => ({ day, open: '10:00', close: '22:00', closed: false })),
}
const haircut = { id: '6752a1f0c2a4b9e1d0a1b2d8', vendorId: barber.id, name: 'Haircut', description: '', price: 30, available: true, removed: false }

function open(path, handle) {
  localStorage.setItem('mallhub-token', 'visitor-token')
  window.history.replaceState({}, '', path)
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, options) => {
    const { pathname, searchParams } = new URL(url)
    if (pathname === '/api/auth/me') return Response.json({ user: visitor })
    return handle(pathname, searchParams, options)
  })
  return render(<BrowserRouter><DataProvider><AuthProvider><ToastProvider><App /></ToastProvider></AuthProvider></DataProvider></BrowserRouter>)
}

it('shows only what the API returns in My Requests, with its counters and request codes', async () => {
  open('/requests', (pathname) => {
    if (pathname === '/api/requests') {
      return Response.json({
        requests: [{
          id: '6752a1f0c2a4b9e1d0a1b2e9', code: 'APT-1008', type: 'barber', status: 'Accepted', vendorId: barber.id,
          vendor: { id: barber.id, name: 'Campus Barber' }, visitorId: visitor.id, slot: riyadhISO(riyadhDate(1), '15:00'),
          createdAt: new Date().toISOString(), history: [],
        }],
        page: 1, limit: 100, total: 1, counts: { pending: 4, active: 1, completed: 7, closed: 0 },
      })
    }
    throw new Error(`Unexpected API call: ${pathname}`)
  })
  const row = (await screen.findByText('APT-1008')).closest('tr')
  expect(within(row).getByText('Campus Barber')).toBeTruthy()
  expect(within(row).getByRole('link', { name: 'View details for APT-1008' }).getAttribute('href')).toBe('/requests/APT-1008')
  // The counters come from the server's `counts`, not from counting the page.
  expect(screen.getByText('Completed', { selector: '.metric span' }).parentElement.textContent).toContain('7')
})

it('shows the server message when someone books the same barber slot first', async () => {
  const user = userEvent.setup()
  const date = riyadhDate(1)
  const wanted = riyadhISO(date, '15:00')
  const posted = []
  open(`/vendors/${barber.id}/book`, (pathname, query, request) => {
    if (pathname === `/api/vendors/${barber.id}`) return Response.json({ vendor: barber, offerings: [haircut], offers: [] })
    if (pathname === '/api/requests/barber-slots') {
      expect(query.get('date')).toBe(date)
      return Response.json({ vendorId: barber.id, date, unavailableReason: '', slots: [{ slot: wanted, available: true }] })
    }
    if (pathname === '/api/requests/appointments') {
      posted.push(JSON.parse(request.body))
      return Response.json({ error: {
        code: 'CONFLICT', message: 'That slot was just booked. Choose another time.', fields: { slot: 'That slot was just booked. Choose another time.' },
      } }, { status: 409 })
    }
    throw new Error(`Unexpected API call: ${pathname}`)
  })

  await user.click(await screen.findByRole('radio', { name: '15:00' }))
  await user.click(screen.getByRole('button', { name: 'Review booking' }))
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Submit booking' }))
  expect(await screen.findByText('That slot was just booked. Choose another time.')).toBeTruthy()
  expect(posted).toEqual([{ vendorId: barber.id, serviceId: haircut.id, slot: wanted }])
})
