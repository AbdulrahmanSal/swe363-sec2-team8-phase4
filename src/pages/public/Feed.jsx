import { useState } from 'react'
import { Link } from 'react-router-dom'
import { getFeed } from '../../api/public.js'
import useApi from '../../hooks/useApi.js'
import PublicLoadError from './PublicLoadError.jsx'
import useNow from '../../hooks/useNow.js'
import { fmt } from '../../utils/format.js'
import { PageHeader, FilterChips, Modal, StatusBadge, EmptyState } from '../../components/common/index.js'
const kinds = {
  All: 'all',
  Announcements: 'announcements',
  'Club events': 'events',
  Offers: 'offers',
  Matches: 'matches',
}
const labels = Object.fromEntries(Object.entries(kinds).map(([label, kind]) => [kind, label]))
const source = (item) => item.club || item.vendorName || 'Mall management'

/** S03 · VIS01. The API applies publication and visibility rules for every item. */
export default function Feed() {
  const now = useNow()
  const [filter, setFilter] = useState('All')
  const [selected, setSelected] = useState(null)
  const kind = kinds[filter]
  const { data, error, loading, reload } = useApi((signal) => getFeed(kind, signal), [kind, now])
  const items = (data?.items ?? []).filter(item => kind === 'all' || item.kind === kind)
  const detail = selected && items.find(item => item.id === selected.id && item.kind === selected.kind)
  return <><PageHeader id="S03" screenName="Mall feed" title="What’s happening at the mall" subtitle="Discover announcements, club activities, vendor offers, and upcoming screenings." />
    <FilterChips options={Object.keys(kinds)} value={filter} onChange={setFilter} />
    {error ? <PublicLoadError title="Could not load the mall feed" error={error} retry={reload} /> : loading && !items.length
      ? <p role="status">Loading mall feed…</p> : items.length ? <div className="grid">{items.map(item => <article className="card" key={`${item.kind}-${item.id}`}>
      <div className="row between"><StatusBadge status={labels[item.kind]} /><span className="tiny muted">{source(item)}</span></div>
      <h2 style={{ marginTop: 15 }}>{item.title}</h2><p className="muted">{item.text}</p>
      <div className="cardfooter"><span className="tiny muted">{fmt(item.date)}</span><button type="button" className="small" onClick={() => setSelected({ id: item.id, kind: item.kind })} aria-label={`View details: ${item.title}`}>View details</button></div>
    </article>)}</div> : <EmptyState title="No content to show" message="There are no published items for this filter." action={<button type="button" onClick={() => setFilter('All')}>Show all</button>} />}
    {detail && <Modal title={detail.title} onClose={() => setSelected(null)} actions={<><button type="button" onClick={() => setSelected(null)}>Close</button>{detail.kind === 'offers' && <Link className="button primary" to={`/vendors/${detail.vendorId}`} onClick={() => setSelected(null)}>View vendor</Link>}</>}>
      <p><StatusBadge status={labels[detail.kind]} /> <span className="muted">{source(detail)}</span></p><p className="preserve-lines">{detail.text}</p>
      <dl className="info">{detail.kind === 'announcements' ? <><dt>Published</dt><dd>{fmt(detail.date)}</dd></> : <><dt>{detail.kind === 'matches' ? 'Kick-off' : 'Starts'}</dt><dd>{fmt(detail.start)}</dd>{detail.end && <><dt>Ends</dt><dd>{fmt(detail.end)}</dd></>}{detail.location && <><dt>Location</dt><dd>{detail.location}</dd></>}</>}</dl>
      <p className="tiny muted">Times shown in Asia/Riyadh.</p>
    </Modal>}
  </>
}
