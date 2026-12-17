import { useCallback, useEffect, useState } from 'react'
import { Mail, Trash2, X } from 'lucide-react'
import {
  createExceptionRecipient,
  deleteExceptionRecipient,
  fetchExceptionRecipients,
} from '../../api/exceptions'
import { useAuth } from '../../common/auth/AuthContext'
import { errorMessage } from '../../utils/errors'

const inputClass =
  'rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-emerald-400 focus:outline-none disabled:bg-slate-50'
const primaryButton =
  'inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60'

/** The Exceptions page's Emails button opens this: the saved addresses. Admins edit; staff read. */
export function ExceptionEmailsModal({ onClose }) {
  const { user } = useAuth()
  const isAdmin = user?.role === 'admin'
  const [recipients, setRecipients] = useState([])
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const loadRecipients = useCallback(async () => {
    setRecipients((await fetchExceptionRecipients()) ?? [])
  }, [])

  useEffect(() => {
    loadRecipients().catch((err) => setError(errorMessage(err)))
  }, [loadRecipients])

  useEffect(() => {
    const onKeyDown = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  async function run(action) {
    setBusy(true)
    setError('')
    try {
      await action()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  function add(e) {
    e.preventDefault()
    if (!email.trim()) return
    run(async () => {
      await createExceptionRecipient({ name: name.trim(), email: email.trim() })
      setName('')
      setEmail('')
      await loadRecipients()
    })
  }

  function remove(recipient) {
    if (!window.confirm(`Remove ${recipient.email}? It will stop getting exception emails.`)) return
    run(async () => {
      await deleteExceptionRecipient(recipient.id)
      await loadRecipients()
    })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="exception-emails-title"
        className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 p-5">
          <div>
            <h2 id="exception-emails-title" className="text-base font-semibold text-slate-900">Exception emails</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              These addresses are emailed about each new exception, and every 7 days while it&rsquo;s still pending.
            </p>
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
        {error && <p className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        {isAdmin && (
          <form onSubmit={add} className="space-y-2">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Name (optional)"
              aria-label="Name"
              className={`${inputClass} w-full`}
            />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.com"
              aria-label="Email"
              className={`${inputClass} w-full`}
            />
            <div className="flex justify-end">
              <button type="submit" disabled={busy || !email.trim()} className={primaryButton}>Add email</button>
            </div>
          </form>
        )}
        {recipients.length === 0 ? (
          <div className="mt-4 flex flex-col items-center rounded-xl border border-dashed border-slate-300 px-6 py-10 text-center">
            <Mail className="h-8 w-8 text-slate-300" />
            <p className="mt-3 text-sm font-semibold text-slate-900">No saved emails yet</p>
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-slate-100">
            {recipients.map((recipient) => (
              <li key={recipient.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0 text-sm">
                  {recipient.name && <p className="font-semibold text-slate-700">{recipient.name}</p>}
                  <p className="break-all text-slate-600">{recipient.email}</p>
                </div>
                {isAdmin && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => remove(recipient)}
                    aria-label={`Remove ${recipient.email}`}
                    title="Remove"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-red-600 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
        </div>
      </div>
    </div>
  )
}
