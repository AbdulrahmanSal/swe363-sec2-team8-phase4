import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import * as auth from '../api/auth.js'
import { ApiError, getToken, onSessionExpired, setToken } from '../api/client.js'
import { getVendor } from '../api/public.js'
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from '../data/mockData.js'

const AuthContext = createContext(null)

function failure(error) {
  return { ok: false, errors: error instanceof ApiError && error.fields ? error.fields : { form: error.message } }
}

async function withVendorDetails(user, signal) {
  if (!user.vendor) return user
  try {
    const { vendor } = await getVendor(user.vendor.id, signal)
    return { ...user, vendor }
  } catch (error) {
    if (signal?.aborted) throw error
    // /auth/me supplies a summary even if the public profile endpoint is unavailable.
    return {
      ...user,
      vendor: { weeklyHours: [], description: '', location: '', email: '', phone: '', isOpen: false, ...user.vendor },
    }
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(() => Boolean(getToken()))
  const [sessionError, setSessionError] = useState(null)
  const [restoreAttempt, setRestoreAttempt] = useState(0)
  const operation = useRef(0)

  const clearUser = useCallback(() => {
    setUser(null)
    setLoading(false)
    setSessionError(null)
  }, [])
  const logout = useCallback(() => {
    operation.current += 1
    setToken(null)
    clearUser()
  }, [clearUser])

  const retrySession = useCallback(() => setRestoreAttempt((attempt) => attempt + 1), [])

  useEffect(() => onSessionExpired(clearUser), [clearUser])

  useEffect(() => {
    const token = getToken()
    if (!token) return
    const controller = new AbortController()
    const { signal } = controller
    const attempt = operation.current
    const current = () => !signal.aborted && attempt === operation.current
    setLoading(true)
    setSessionError(null)

    async function restore() {
      try {
        const result = await auth.me(signal)
        const profile = await withVendorDetails(result.user, signal)
        if (current() && getToken() === token) setUser(profile)
      } catch (error) {
        if (!current()) return
        if (error.status === 401 || error.status === 403) {
          if (getToken() === token) setToken(null)
          setUser(null)
        } else {
          setSessionError(error)
        }
      } finally {
        if (current()) setLoading(false)
      }
    }

    void restore()
    return () => controller.abort()
  }, [restoreAttempt])

  const login = useCallback(async (input) => {
    const attempt = ++operation.current
    setSessionError(null)
    try {
      const result = await auth.login(input)
      const profile = await withVendorDetails(result.user)
      if (attempt !== operation.current) return { ok: false, errors: { form: 'Sign-in was cancelled.' } }
      setToken(result.token)
      setUser(profile)
      return { ok: true, user: profile }
    } catch (error) {
      return failure(error)
    } finally {
      if (attempt === operation.current) setLoading(false)
    }
  }, [])

  const loginAs = useCallback((email) => {
    if (!DEMO_ACCOUNTS.some((account) => account.email === email)) {
      return Promise.resolve({ ok: false, errors: { form: 'Choose a demo account.' } })
    }
    return login({ email, password: DEMO_PASSWORD })
  }, [login])

  const register = useCallback(async (input) => {
    try {
      await auth.register(input)
      return { ok: true }
    } catch (error) {
      return failure(error)
    }
  }, [])

  const updateName = useCallback(async (name) => {
    const attempt = operation.current
    try {
      const result = await auth.updateName(name)
      if (attempt === operation.current) {
        setUser((current) => current?.id === result.user.id ? { ...current, ...result.user, vendor: current.vendor } : current)
      }
      return { ok: true }
    } catch (error) {
      return failure(error)
    }
  }, [])

  const changePassword = useCallback(async (input) => {
    try {
      await auth.changePassword(input)
      return { ok: true }
    } catch (error) {
      return failure(error)
    }
  }, [])

  const value = useMemo(() => ({
    user, role: user?.role ?? 'guest', ownVendor: user?.vendor ?? null,
    login, loginAs, logout, register, updateName, changePassword, loading, sessionError, retrySession,
  }), [user, login, loginAs, logout, register, updateName, changePassword, loading, sessionError, retrySession])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth() must be used inside <AuthProvider>')
  return ctx
}
