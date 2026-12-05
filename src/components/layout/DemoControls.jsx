import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import { DEMO_ACCOUNTS } from '../../data/mockData.js'

const HOME = { visitor: '/', vendor: '/vendor', admin: '/admin' }

export default function DemoControls() {
  const { user, loginAs, logout, loading } = useAuth()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function switchTo(email) {
    setError('')
    if (!email) {
      logout()
      navigate('/')
      return
    }
    setBusy(true)
    try {
      const result = await loginAs(email)
      if (result.ok) navigate(HOME[result.user.role] ?? '/')
      else setError(Object.values(result.errors)[0])
    } finally {
      setBusy(false)
    }
  }

  return (
    <span className="mh-demo-controls">
      <label>
        <span>Demo account</span>
        <select aria-label="Demo account" value={user?.email ?? ''} disabled={busy || loading} onChange={(event) => switchTo(event.target.value)}>
          <option value="">Signed out</option>
          {user && !DEMO_ACCOUNTS.some((account) => account.email === user.email) && <option value={user.email}>{user.name}</option>}
          {DEMO_ACCOUNTS.map(({ email, label }) => <option key={email} value={email}>{label}</option>)}
        </select>
      </label>
      {busy ? <small role="status">Signing in…</small> : <small>Reset demo from <code>server/</code> with <code>npm run seed</code>.</small>}
      {error && <small role="alert">{error}</small>}
    </span>
  )
}
