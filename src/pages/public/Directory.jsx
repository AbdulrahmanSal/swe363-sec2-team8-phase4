import { useState } from 'react'
import { Link } from 'react-router-dom'
import { getCategories, getVendors } from '../../api/public.js'
import useApi from '../../hooks/useApi.js'
import PublicLoadError from './PublicLoadError.jsx'
import { PageHeader, FormField, StatusBadge, EmptyState } from '../../components/common/index.js'
/** S04 · VIS02. Search and category filters combine, showing active businesses only. */
export default function Directory() {
  const [search, setSearch] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const categories = useApi(getCategories)
  const directory = useApi((signal) => getVendors({ search, categoryId }, signal), [search, categoryId])
  const clear = () => { setSearch(''); setCategoryId('') }
  const vendors = directory.data?.vendors ?? []
  const categoryOptions = [
    { value: '', label: 'All' },
    ...(categories.data?.categories ?? []).map(({ id, name }) => ({ value: id, label: name })),
  ]
  return <><PageHeader id="S04" title="Vendor directory" subtitle="Find a business and explore its offerings and available services." />
    <div className="filters"><FormField label="Search businesses" type="search" placeholder="Search by business name…" value={search} onChange={event => setSearch(event.target.value)} /><FormField label="Category" as="select" value={categoryId} onChange={event => setCategoryId(event.target.value)} options={categoryOptions} disabled={categories.loading || Boolean(categories.error)} /><button type="button" className="small" onClick={clear}>Clear</button></div>
    {categories.error && <PublicLoadError title="Could not load categories" error={categories.error} retry={categories.reload} />}
    {directory.loading ? <p role="status">Loading businesses…</p> : directory.error ? (
      <PublicLoadError title="Could not load businesses" error={directory.error} retry={directory.reload} />
    ) : <>
    <p className="tiny muted" role="status">{vendors.length} {vendors.length === 1 ? 'business' : 'businesses'} found</p>
    {vendors.length ? <div className="grid three">{vendors.map(vendor => <article className="card" key={vendor.id}><div className="placeholder" aria-hidden="true">BUSINESS IMAGE</div><div className="row between"><h2>{vendor.name}</h2><StatusBadge status={vendor.isOpen ? 'Open' : 'Closed'} /></div><p className="tiny muted">{vendor.categoryName}</p><p>{vendor.description}</p><div className="cardfooter"><span className="tiny muted">{vendor.location}</span><Link to={`/vendors/${vendor.id}`} className="button small" aria-label={`View business: ${vendor.name}`}>View business</Link></div></article>)}</div> : <EmptyState title="No businesses found" message="Try a different name or category." action={<button type="button" onClick={clear}>Clear filters</button>} />}
    </>}
  </>
}
