import { useCallback, useEffect, useState } from 'react'
import { ExternalLink, Pencil, Plus, Trash2, X } from 'lucide-react'
import { createResource, deleteResource, fetchResources, updateResource } from '../../api/resources'
import { useAuth } from '../../common/auth/AuthContext'
import { errorMessage } from '../../utils/errors'
import ResourceFileIcon from '../ResourceFileIcon'

const inputClass =
  'mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-emerald-400 focus:outline-none'

const emptyForm = { url: '', title: '', category: '', description: '', position: 0, is_active: true }

function formFromResource(resource) {
  return resource
    ? {
        url: resource.url,
        title: resource.title,
        category: resource.category,
        description: resource.description,
        position: resource.position,
        is_active: resource.is_active,
      }
    : emptyForm
}

function ResourceModal({ resource, categories, onClose, onSaved }) {
  const [form, setForm] = useState(() => formFromResource(resource))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const onKeyDown = (e) => e.key === 'Escape' && !saving && onClose()
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose, saving])

  function handleChange(e) {
    const { name, value, type, checked } = e.target
    setForm((f) => ({ ...f, [name]: type === 'checkbox' ? checked : value }))
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    const payload = {
      ...form,
      url: form.url.trim(),
      title: form.title.trim(),
      category: form.category.trim(),
      position: Number(form.position) || 0,
    }
    try {
      const saved = resource ? await updateResource(resource.id, payload) : await createResource(payload)
      onSaved(saved)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4" onClick={() => !saving && onClose()}>
      <form
        role="dialog"
        aria-modal="true"
        aria-label={resource ? `Edit ${resource.title}` : 'New resource'}
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-white shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 p-5">
          <h2 className="text-base font-semibold text-slate-900">{resource ? `Edit ${resource.title}` : 'New resource'}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          <div>
            <label htmlFor="resource-url" className="text-xs font-medium text-slate-500">Google Drive link</label>
            <input
              id="resource-url"
              name="url"
              type="url"
              required
              value={form.url}
              onChange={handleChange}
              placeholder="https://drive.google.com/file/d/…"
              className={inputClass}
            />
            <p className="mt-1.5 text-xs text-slate-400">
              A PDF, Word, Excel or XML file in Drive, or a Google Doc / Sheet / Slides. In Drive, choose Share and set
              General access to <span className="font-medium text-slate-500">Anyone with the link</span>, or borrowers
              won't be able to open it.
            </p>
          </div>
          <div>
            <label htmlFor="resource-title" className="text-xs font-medium text-slate-500">Title</label>
            <input
              id="resource-title"
              name="title"
              value={form.title}
              onChange={handleChange}
              placeholder="Leave blank to use the file's name in Drive"
              className={inputClass}
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="resource-category" className="text-xs font-medium text-slate-500">Category</label>
              <input
                id="resource-category"
                name="category"
                list="resource-categories"
                value={form.category}
                onChange={handleChange}
                placeholder="e.g. Fix & Flip, FAQ"
                className={inputClass}
              />
              <datalist id="resource-categories">
                {categories.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
            <div>
              <label htmlFor="resource-position" className="text-xs font-medium text-slate-500">Order in category</label>
              <input
                id="resource-position"
                name="position"
                type="number"
                min="0"
                value={form.position}
                onChange={handleChange}
                className={inputClass}
              />
            </div>
          </div>
          <div>
            <label htmlFor="resource-desc" className="text-xs font-medium text-slate-500">Description for borrowers</label>
            <textarea id="resource-desc" name="description" rows={3} value={form.description} onChange={handleChange} className={inputClass} />
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              name="is_active"
              checked={form.is_active}
              onChange={handleChange}
              className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            Visible to borrowers
          </label>

          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-200 p-4">
          <button type="button" onClick={onClose} disabled={saving} className="rounded-lg px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {saving ? 'Saving…' : resource ? 'Save' : 'Add resource'}
          </button>
        </div>
      </form>
    </div>
  )
}

export default function ResourcesSection() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'admin'
  const [resources, setResources] = useState([])
  const [showInactive, setShowInactive] = useState(true)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(null) // a resource, 'new', or null

  const load = useCallback(() => {
    setLoading(true)
    fetchResources(showInactive ? {} : { active: 'true' })
      .then((data) => setResources(data ?? []))
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setLoading(false))
  }, [showInactive])

  useEffect(() => {
    load()
  }, [load])

  async function remove(resource) {
    if (!window.confirm(`Delete ${resource.title}? Borrowers will no longer see it. The file stays in Google Drive.`)) return
    try {
      await deleteResource(resource.id)
      load()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  const categories = [...new Set(resources.map((r) => r.category || 'Other'))]

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-sm text-slate-600">
          <input
            type="checkbox"
            checked={showInactive}
            onChange={(e) => setShowInactive(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
          />
          Show hidden
        </label>
        {isAdmin && (
          <button
            type="button"
            onClick={() => setEditing('new')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" />
            Add resource
          </button>
        )}
      </div>

      {error && <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      {loading && resources.length === 0 ? (
        <p className="mt-4 text-sm text-slate-500">Loading resources…</p>
      ) : resources.length === 0 ? (
        <p className="mt-4 text-sm text-slate-500">
          No resources yet.{isAdmin && ' Add a Google Drive link to share it in the borrower Resource Center.'}
        </p>
      ) : (
        <div className="mt-4 space-y-6">
          {categories.map((category) => (
            <section key={category}>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">{category}</h3>
              <ul className="mt-2 divide-y divide-slate-100 rounded-lg border border-slate-200">
                {resources
                  .filter((r) => (r.category || 'Other') === category)
                  .map((resource) => (
                    <li key={resource.id} className={`flex flex-wrap items-center gap-3 px-4 py-3 ${resource.is_active ? '' : 'opacity-60'}`}>
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                        <ResourceFileIcon fileType={resource.file_type} className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold text-slate-900">{resource.title}</p>
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                            {resource.file_type}
                          </span>
                          {!resource.is_active && (
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500">Hidden</span>
                          )}
                        </div>
                        {resource.description && <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">{resource.description}</p>}
                        <a
                          href={resource.open_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-1 inline-flex max-w-full items-center gap-1 text-xs font-medium text-emerald-700 hover:underline"
                        >
                          <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{resource.file_name || 'Open in Google Drive'}</span>
                        </a>
                      </div>
                      {isAdmin && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditing(resource)}
                            aria-label={`Edit ${resource.title}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => remove(resource)}
                            aria-label={`Delete ${resource.title}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-400 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      )}
                    </li>
                  ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      {editing && (
        <ResourceModal
          resource={editing === 'new' ? null : editing}
          categories={categories.filter((c) => c !== 'Other')}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            load()
          }}
        />
      )}
    </div>
  )
}
