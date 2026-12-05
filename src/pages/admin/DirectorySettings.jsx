import { useState } from 'react'
import { Link } from 'react-router-dom'
import { createCategory, deleteCategory, listCategories, renameCategory } from '../../api/categories.js'
import { useAuth } from '../../context/AuthContext.jsx'
import useApi from '../../hooks/useApi.js'
import useToastMessage from '../vendor/useToastMessage.js'
import {
  AccessRestricted,
  ConfirmDialog,
  EmptyState,
  ErrorSummary,
  FormField,
  LoadError,
  LoadingState,
  Modal,
  PageHeader,
  Toast,
} from '../vendor/VendorUi.jsx'
import { toFormErrors, validateCategory } from '../vendor/vendorUtils.js'
import '../vendor/vendor.css'

/** S19 · Directory settings (ADM03). Categories and their vendor counts come from /api/admin/categories. */
export default function DirectorySettings() {
  const { role } = useAuth()
  if (role !== 'admin') {
    return <AccessRestricted message="Only the mall administrator can manage directory categories." />
  }
  return <CategoryManager />
}

function CategoryManager() {
  const { data, error, loading, reload } = useApi(listCategories)
  const [editing, setEditing] = useState(null) // null | 'new' | category record
  const [removing, setRemoving] = useState(null)
  const [toast, showToast] = useToastMessage()
  const categories = data?.categories ?? []

  /** Returns { ok } or { errors }; a duplicate name comes back from the server as fields.name (409). */
  async function saveCategory(name) {
    const clean = name.trim()
    try {
      // Vendors point at the category id, so renaming updates every vendor at once.
      if (editing === 'new') await createCategory(clean)
      else await renameCategory(editing.id, clean)
    } catch (err) {
      return { errors: toFormErrors(err) }
    }
    setEditing(null)
    reload()
    showToast('Category saved.')
    return { ok: true }
  }

  // Throws on failure (e.g. 422 if a vendor was assigned meanwhile), so the dialog shows the message.
  async function removeCategory(category) {
    await deleteCategory(category.id)
    reload()
    showToast('Category removed.')
  }

  return (
    <section>
      <PageHeader
        id="S19"
        screenName="Directory settings"
        eyebrow="Administration"
        title="Directory settings"
        subtitle="Manage category labels. Vendor locations and other profile fields are edited in Vendor management."
        actions={
          <button type="button" className="primary" onClick={() => setEditing('new')}>
            Add category
          </button>
        }
      />

      <section className="panel">
        {!data ? (
          loading ? (
            <LoadingState message="Loading categories…" />
          ) : (
            <LoadError title="Could not load categories" error={error} retry={reload} />
          )
        ) : categories.length ? (
          <div className="tablewrap vd-table">
            <table>
              <caption className="visuallyhidden">Directory categories</caption>
              <thead>
                <tr>
                  <th scope="col">Category</th>
                  <th scope="col">Assigned vendors</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {categories.map((c) => (
                  <tr key={c.id}>
                    <td data-label="Category">
                      <span className="vd-cellmain">{c.name}</span>
                    </td>
                    <td data-label="Assigned vendors">{c.vendorCount}</td>
                    <td data-label="Actions">
                      <div className="vd-actions">
                        <button type="button" className="small" onClick={() => setEditing(c)} aria-label={`Edit ${c.name}`}>
                          Edit
                        </button>
                        <button type="button" className="small danger" onClick={() => setRemoving(c)} aria-label={`Remove ${c.name}`}>
                          Remove
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="No categories" message="Add a category so vendors can be grouped in the directory." />
        )}

        <div className="notice sectiongap">
          Categories organize search results. Business type controls restaurant, barber, laundry, or informational store workflows.
        </div>
        <Link className="button" to="/admin/vendors">
          Edit vendor information
        </Link>
      </section>

      {editing && (
        <CategoryForm
          category={editing === 'new' ? null : editing}
          categories={categories}
          onSave={saveCategory}
          onClose={() => setEditing(null)}
        />
      )}

      {removing && removing.vendorCount > 0 && (
        <Modal title="Category in use" onClose={() => setRemoving(null)}>
          <div className="errorbox" role="alert">
            {removing.name} cannot be removed while {removing.vendorCount}{' '}
            {removing.vendorCount === 1 ? 'vendor uses' : 'vendors use'} it. Move those vendors to another category first.
          </div>
          <div className="actions">
            <button type="button" onClick={() => setRemoving(null)}>
              Close
            </button>
            <Link className="button primary" to="/admin/vendors">
              Vendor management
            </Link>
          </div>
        </Modal>
      )}
      {removing && removing.vendorCount === 0 && (
        <ConfirmDialog
          title="Remove category"
          message={`Remove ${removing.name}? It will no longer appear in the directory filter.`}
          confirmLabel="Remove"
          danger
          onConfirm={() => removeCategory(removing)}
          onClose={() => setRemoving(null)}
        />
      )}
      <Toast message={toast} />
    </section>
  )
}

function CategoryForm({ category, categories, onSave, onClose }) {
  const [name, setName] = useState(category?.name ?? '')
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

  async function submit(e) {
    e.preventDefault()
    const found = validateCategory(name, categories, category?.id ?? null)
    setErrors(found)
    if (Object.keys(found).length) return
    setSaving(true)
    const result = await onSave(name)
    if (result?.errors) {
      setErrors(result.errors)
      setSaving(false)
    }
  }

  return (
    <Modal title={category ? 'Edit category' : 'Add category'} onClose={onClose} busy={saving}>
      <form onSubmit={submit} noValidate>
        <ErrorSummary errors={errors} />
        <FormField label="Category name" value={name} onChange={(e) => setName(e.target.value)} error={errors.name} />
        <div className="actions">
          <button type="button" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="primary" disabled={saving}>
            {saving ? 'Saving…' : 'Save category'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
