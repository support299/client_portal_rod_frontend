import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, Check, Pencil, RotateCcw, Trash2, X } from 'lucide-react'
import { createException, deleteException, fetchExceptions, updateException } from '../../api/exceptions'
import { errorMessage } from '../../utils/errors'
import { formatDate } from '../../utils/format'

const inputClass =
  'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-emerald-400 focus:outline-none'
const iconButton =
  'flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50'
const primaryButton =
  'inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60'
const cancelButton = 'rounded-lg px-3 py-1.5 text-sm font-semibold text-slate-600 hover:bg-slate-100'

function NewExceptionForm({ loanId, onCreated }) {
  const [body, setBody] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function submit(e) {
    e.preventDefault()
    if (!body.trim()) return
    setSaving(true)
    setError('')
    try {
      await createException(loanId, { body: body.trim() })
      setBody('')
      await onCreated()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-2">
      <label htmlFor="new-loan-exception" className="sr-only">New exception</label>
      <textarea
        id="new-loan-exception"
        rows={3}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder="Describe the exception: issue, special request…"
        className={inputClass}
      />
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-slate-400">Emailed to the addresses on the Exceptions page, with a reminder every 7 days while pending.</p>
        <button type="submit" disabled={saving || !body.trim()} className={primaryButton}>
          {saving ? 'Adding…' : 'Add exception'}
        </button>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </form>
  )
}

function ExceptionCard({ loanId, exception, onChanged, onError }) {
  const [editing, setEditing] = useState(false)
  const [body, setBody] = useState(exception.body)
  const [busy, setBusy] = useState(false)
  const resolved = exception.status === 'resolved'

  async function run(action) {
    setBusy(true)
    onError('')
    try {
      await action()
      await onChanged()
      return true
    } catch (err) {
      onError(errorMessage(err))
      return false
    } finally {
      setBusy(false)
    }
  }

  async function save(e) {
    e.preventDefault()
    if (!body.trim()) return
    if (await run(() => updateException(loanId, exception.id, { body: body.trim() }))) setEditing(false)
  }

  const edited = exception.updated_at && new Date(exception.updated_at) - new Date(exception.created_at) > 1000

  return (
    <li className="rounded-lg border border-slate-200 p-3">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs text-slate-500">
          <span className="font-semibold text-slate-700">{exception.author?.full_name || 'Former user'}</span>
          {' · '}
          {formatDate(exception.created_at, true)}
          {edited && <span className="text-slate-400"> · edited</span>}
          <span
            className={`ml-2 rounded-full px-2 py-0.5 font-medium ${
              resolved ? 'bg-slate-100 text-slate-500' : 'bg-amber-50 text-amber-700'
            }`}
          >
            {resolved ? 'Resolved' : 'Pending'}
          </span>
        </p>
        {exception.can_edit && !editing && (
          <div className="flex shrink-0 items-center">
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                run(() => updateException(loanId, exception.id, { status: resolved ? 'pending' : 'resolved' }))}
              aria-label={resolved ? 'Reopen exception' : 'Mark exception resolved'}
              title={resolved ? 'Reopen' : 'Mark resolved'}
              className={`${iconButton} hover:text-emerald-700`}
            >
              {resolved ? <RotateCcw className="h-3.5 w-3.5" /> : <Check className="h-4 w-4" />}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setBody(exception.body)
                setEditing(true)
              }}
              aria-label="Edit exception"
              title="Edit"
              className={iconButton}
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                window.confirm('Delete this exception?') && run(() => deleteException(loanId, exception.id))}
              aria-label="Delete exception"
              title="Delete"
              className={`${iconButton} hover:text-red-600`}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {editing ? (
        <form onSubmit={save} className="mt-2 space-y-2">
          <textarea rows={3} value={body} onChange={(e) => setBody(e.target.value)} className={inputClass} />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditing(false)} className={cancelButton}>Cancel</button>
            <button type="submit" disabled={busy || !body.trim()} className={primaryButton}>
              {busy ? 'Saving…' : 'Save'}
            </button>
          </div>
        </form>
      ) : (
        <p className="mt-1.5 whitespace-pre-wrap break-words text-sm text-slate-800">{exception.body}</p>
      )}
    </li>
  )
}

/** The loan page's Exceptions button opens this: the loan's exceptions in a modal. */
export function LoanExceptionsModal({ loanId, loanLabel, readOnly = false, onClose }) {
  useEffect(() => {
    const onKeyDown = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="loan-exceptions-title"
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 p-5">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
              <AlertTriangle className="h-4 w-4" />
            </span>
            <div>
              <h2 id="loan-exceptions-title" className="text-base font-semibold text-slate-900">Exceptions</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Issues and special requests on {loanLabel}. Every loan&rsquo;s are also on the Exceptions tab.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="overflow-y-auto p-5">
          <LoanExceptions loanId={loanId} readOnly={readOnly} />
        </div>
      </div>
    </div>
  )
}

/** A loan's exceptions (issues, special requests) for staff: add, edit and delete. Also listed on the Exceptions tab. */
// readOnly: the viewer was granted read-only access to the loan, so no adding or editing
export default function LoanExceptions({ loanId, readOnly = false }) {
  const [exceptions, setExceptions] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    try {
      const list = await fetchExceptions(loanId)
      setExceptions(list ?? [])
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [loanId])

  useEffect(() => {
    load()
  }, [load])

  return (
    <div className="space-y-4">
      {!readOnly && <NewExceptionForm loanId={loanId} onCreated={load} />}

      {error && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}{' '}
          <button type="button" onClick={() => setError('')} className="font-semibold underline">Dismiss</button>
        </p>
      )}

      {loading ? (
        <p className="text-sm text-slate-500">Loading exceptions…</p>
      ) : exceptions.length === 0 ? (
        <p className="text-sm text-slate-400">No exceptions on this loan.</p>
      ) : (
        <ul className="space-y-2">
          {exceptions.map((exception) => (
            <ExceptionCard
              key={exception.id}
              loanId={loanId}
              exception={exception}
              onChanged={load}
              onError={setError}
            />
          ))}
        </ul>
      )}
    </div>
  )
}
