import { useCallback, useEffect, useRef, useState } from 'react'
import * as api from '../../api/admin.js'

const empty = () => ({ users: [], vendors: [], categories: [], requests: [], offers: [], announcements: [], matches: [], events: [], activity: [], dashboard: null })
const clean = record => Object.fromEntries(Object.entries(record).filter(([key]) => !['id', 'removed', 'removedReason', 'vendorId'].includes(key)))
export default function useAdminData(user) {
  const [data, setData] = useState(empty), [loading, setLoading] = useState(true), [error, setError] = useState(null)
  const generation = useRef(0), controller = useRef(null)
  const userId = user?.role === 'admin' ? user.id : null
  const userRef = useRef(user)
  useEffect(() => { userRef.current = user }, [user])
  const reload = useCallback(async () => {
    const version = ++generation.current
    controller.current?.abort()
    const next = new AbortController()
    controller.current = next
    if (!userId) { setData(empty()); setLoading(false); setError(null); return }
    setLoading(true)
    try {
      const [dashboard, vendors, announcements, matches, visitors, events, offers] = await Promise.all([
        api.getDashboard(next.signal), api.getVendors({}, next.signal), api.getAnnouncements(next.signal), api.getMatches(next.signal),
        api.getVisitors({}, next.signal), api.getEvents({}, next.signal), api.getOffers({}, next.signal),
      ])
      if (version !== generation.current) return
      setData({ ...empty(), dashboard, vendors: vendors.vendors, categories: vendors.categories,
        users: [...visitors.visitors, ...vendors.vendors.map(v => v.representative).filter(Boolean), userRef.current],
        announcements: announcements.announcements, matches: matches.matches, events: events.events, offers: offers.offers, activity: dashboard.activity })
      setError(null)
    } catch (e) {
      if (version !== generation.current || e.name === 'AbortError') return
      if ([401, 403].includes(e.status)) setData(empty())
      setError(e)
    } finally { if (version === generation.current) setLoading(false) }
  }, [userId])
  useEffect(() => {
    setData(empty())
    reload()
    // This is a request sequence counter, not a DOM-node ref: invalidate stale responses.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    return () => { generation.current++; controller.current?.abort() }
  }, [reload])

  async function save(task) {
    const result = await task()
    // A failed refresh must not report a successful mutation as failed and cause duplicate submissions.
    if (userRef.current?.id === userId && userRef.current?.role === 'admin') await reload()
    return result
  }
  const add = (collection, record) => {
    const body = clean(record)
    if (collection === 'vendors') return save(() => api.createVendor(body))
    if (collection === 'announcements') return save(() => api.createAnnouncement(body))
    if (collection === 'matches') return save(() => api.createMatch(body))
    throw new Error('This collection cannot be created from the admin workspace.')
  }
  const update = (collection, id, changes) => {
    if (collection === 'vendors') {
      if (changes.accountStatus) {
        const old = data.vendors.find(v => v.id === id)?.accountStatus
        const action = changes.accountStatus === 'active' ? old === 'pending' ? 'approve' : 'reactivate' : changes.accountStatus === 'suspended' ? 'suspend' : changes.accountStatus === 'archived' ? 'archive' : null
        if (!action) throw new Error('Invalid vendor status action.')
        return save(() => api.changeVendorStatus(id, action))
      }
      return save(() => api.updateVendor(id, changes))
    }
    if (collection === 'users' && Object.keys(changes).length === 1 && 'club' in changes) return save(() => changes.club ? api.grantClub(id, changes.club) : api.revokeClub(id))
    if (collection === 'announcements') return save(() => changes.removed ? api.removeAnnouncement(id) : api.updateAnnouncement(id, changes))
    if (collection === 'matches') return save(() => changes.removed ? api.removeMatch(id) : api.updateMatch(id, changes))
    if (collection === 'offers' && changes.removed) return save(() => api.removeOffer(id, changes.removedReason))
    if (collection === 'events') return save(() => api.updateEvent(id, changes))
    throw new Error('This change is not supported in the admin workspace.')
  }
  return { ...data, loading, error, reload, add, update,
    remove: (collection, id) => update(collection, id, { removed: true }),
    reviewEvent: (id, decision, reason) => save(() => api.reviewEvent(id, decision, reason)),
  }
}
