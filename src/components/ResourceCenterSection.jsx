import { useEffect, useState } from 'react'
import { ArrowRight, Download, ExternalLink, X } from 'lucide-react'
import { fetchResources } from '../api/resources'
import { errorMessage } from '../utils/errors'
import ResourceFileIcon from './ResourceFileIcon'

// Shows a Drive file in Google's own viewer, with links to open it in Drive or download it
function PreviewModal({ resource, onClose }) {
  useEffect(() => {
    const onKeyDown = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  const buttonClass =
    'inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-2 sm:p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={resource.title}
        onClick={(e) => e.stopPropagation()}
        className="flex h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl"
      >
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 p-4">
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-base font-semibold text-slate-900">{resource.title}</h2>
            <p className="text-xs text-slate-500">{resource.file_type}</p>
          </div>
          <a href={resource.download_url} target="_blank" rel="noopener noreferrer" className={buttonClass}>
            <Download className="h-3.5 w-3.5" />
            Download
          </a>
          <a href={resource.open_url} target="_blank" rel="noopener noreferrer" className={buttonClass}>
            <ExternalLink className="h-3.5 w-3.5" />
            Open in Google Drive
          </a>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <iframe title={resource.title} src={resource.preview_url} className="w-full flex-1 bg-slate-100" allow="autoplay" />
      </div>
    </div>
  )
}

export default function ResourceCenterSection() {
  const [resources, setResources] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [open, setOpen] = useState(null)

  useEffect(() => {
    fetchResources({ active: 'true' })
      .then((data) => setResources(data ?? []))
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setLoading(false))
  }, [])

  if (loading) {
    return <p className="text-sm text-slate-500">Loading resources…</p>
  }

  if (error) {
    return <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
  }

  if (resources.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
        <p className="text-sm text-slate-500">Resources will be listed here when available.</p>
      </div>
    )
  }

  const categories = [...new Set(resources.map((r) => r.category || 'More resources'))]

  return (
    <div className="space-y-8">
      {categories.map((category) => (
        <section key={category}>
          {categories.length > 1 && <h2 className="mb-3 text-sm font-semibold text-slate-700">{category}</h2>}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {resources
              .filter((r) => (r.category || 'More resources') === category)
              .map((resource) => (
                <button
                  key={resource.id}
                  type="button"
                  onClick={() => setOpen(resource)}
                  className="group flex flex-col items-start rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-emerald-300 hover:bg-emerald-50 sm:p-6"
                >
                  <div className="flex w-full items-start justify-between gap-2">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 group-hover:bg-white">
                      <ResourceFileIcon fileType={resource.file_type} />
                    </div>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                      {resource.file_type}
                    </span>
                  </div>
                  <h3 className="mt-3 text-sm font-semibold text-slate-900">{resource.title}</h3>
                  {resource.description && <p className="mt-1 line-clamp-3 text-sm text-slate-500">{resource.description}</p>}
                  <span className="mt-auto flex items-center gap-1 pt-3 text-xs font-semibold text-emerald-700">
                    View
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </button>
              ))}
          </div>
        </section>
      ))}

      {open && <PreviewModal resource={open} onClose={() => setOpen(null)} />}
    </div>
  )
}
