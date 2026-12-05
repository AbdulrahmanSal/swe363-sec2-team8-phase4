import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { BrowserRouter } from 'react-router-dom'
import { expect, it, vi } from 'vitest'
import App from '../src/App.jsx'
import { apiFetch, setToken } from '../src/api/client.js'
import { ToastProvider } from '../src/components/common/Toast.jsx'
import { AuthProvider } from '../src/context/AuthContext.jsx'
import { DataProvider } from '../src/context/DataContext.jsx'

const visitor = { id: '6752a1f0c2a4b9e1d0a1b211', name: 'Demo Visitor', email: 'visitor@demo.test', role: 'visitor', club: '' }
const category = { id: '6752a1f0c2a4b9e1d0a1b201', name: 'Restaurants' }
const vendor = {
  id: '6752a1f0c2a4b9e1d0a1b202', name: 'Campus Bites', categoryName: category.name,
  type: 'restaurant', isOpen: true, accountStatus: 'active', weeklyHours: [],
}

function open(path, handle) {
  window.history.replaceState({}, '', path)
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, options) => handle(new URL(url), options))
  return render(<BrowserRouter><DataProvider><AuthProvider><ToastProvider><App /></ToastProvider></AuthProvider></DataProvider></BrowserRouter>)
}

it('signs in, restores a protected profile and displays the server password error', async () => {
  const user = userEvent.setup()
  const app = open('/login', (url, request) => {
    if (url.pathname === '/api/auth/login') {
      expect(JSON.parse(request.body)).toEqual({ email: visitor.email, password: 'Example123' })
      return Response.json({ token: 'visitor-token', user: visitor })
    }
    if (url.pathname === '/api/feed') return Response.json({ items: [] })
    throw new Error(`Unexpected API call: ${url.pathname}`)
  })

  await user.type(screen.getByLabelText('Email address'), visitor.email)
  await user.type(screen.getByLabelText('Password', { exact: true }), 'Example123')
  await user.click(screen.getByRole('button', { name: 'Sign in', exact: true }))
  await screen.findByRole('heading', { name: 'What’s happening at the mall' })
  expect(localStorage.getItem('mallhub-token')).toBe('visitor-token')
  app.unmount()

  open('/profile', (url, request) => {
    expect(request.headers.Authorization).toBe('Bearer visitor-token')
    if (url.pathname === '/api/auth/me') return Response.json({ user: visitor })
    if (url.pathname === '/api/auth/me/password') {
      expect(request.method).toBe('PATCH')
      return Response.json({ error: {
        code: 'VALIDATION_ERROR', message: 'Check your password.', fields: { current: 'The current password is incorrect.' },
      } }, { status: 400 })
    }
    throw new Error(`Unexpected API call: ${url.pathname}`)
  })
  await user.type(await screen.findByLabelText('Current password'), 'Wrong1234')
  await user.type(screen.getByLabelText(/^New password/), 'Changed1234')
  await user.type(screen.getByLabelText('Confirm new password'), 'Changed1234')
  await user.click(screen.getByRole('button', { name: 'Save changes' }))
  await screen.findByText('The current password is incorrect.', { selector: '.field-error' })
  expect(screen.getByLabelText(/Current password/).getAttribute('aria-invalid')).toBe('true')
})

it('loads the directory, retries a failure, filters by category ID and opens the vendor profile', async () => {
  const user = userEvent.setup()
  let requests = 0
  let selectedCategory = ''
  open('/directory', (url) => {
    if (url.pathname === '/api/categories') return Response.json({ categories: [category] })
    if (url.pathname === '/api/vendors') {
      selectedCategory = url.searchParams.get('categoryId')
      if (++requests === 1) return Response.json({ error: { message: 'Try again shortly.' } }, { status: 503 })
      return Response.json({ vendors: [vendor] })
    }
    if (url.pathname === `/api/vendors/${vendor.id}`) {
      return Response.json({ vendor, offerings: [{ id: 'item-1', name: 'Sold-out sandwich', available: false, price: 15 }], offers: [] })
    }
    throw new Error(`Unexpected API call: ${url.pathname}`)
  })

  await screen.findByRole('heading', { name: 'Could not load businesses' })
  await user.click(screen.getByRole('button', { name: 'Try again' }))
  await screen.findByRole('heading', { name: vendor.name })
  await user.selectOptions(screen.getByLabelText('Category'), category.id)
  await user.click(await screen.findByRole('link', { name: `View business: ${vendor.name}` }))
  expect(selectedCategory).toBe(category.id)
  await screen.findByText('Sold-out sandwich')
  expect(screen.getByText('Unavailable')).toBeTruthy()
})

it('clears the expired token and provides the API error fields', async () => {
  setToken('expired')
  vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(Response.json({ error: {
    code: 'UNAUTHORIZED', message: 'Log in again.', fields: { form: 'Session expired.' },
  } }, { status: 401 }))
  await expect(apiFetch('/auth/me')).rejects.toMatchObject({
    status: 401, code: 'UNAUTHORIZED', message: 'Log in again.', fields: { form: 'Session expired.' },
  })
  expect(localStorage.getItem('mallhub-token')).toBeNull()
})
