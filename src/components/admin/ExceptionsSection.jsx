import { useCallback, useEffect, useState } from 'react'
import { Link, useOutletContext, useSearchParams } from 'react-router-dom'
import { AlertTriangle, Mail, Search, Trash2 } from 'lucide-react'
import { deleteException, fetchAllExceptions } from '../../api/exceptions'
import { useAuth } from '../../common/auth/AuthContext'
import { errorMessage } from '../../utils/errors'
import { formatDate } from '../../utils/format'
import CountBadge from './CountBadge'
import { ExceptionEmailsModal } from './ExceptionEmails'
import SyncIssuesSection from './SyncIssuesSection'

/**
 * Exceptions page: two tabs. "Exceptions" lists what staff entered on deals; "Sync issues"
 * (admins only) lists CRM opportunities that couldn't become loans. The tab is kept in ?tab=.
 */
export default function ExceptionsSection() {
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const { exceptionCounts } = useOutletContext()
  const tabs = [
    { key: 'exceptions', label: 'Exceptions', count: exceptionCounts.exceptions, countLabel: 'pending' },
    ...(user?.role === 'admin'
      ? [{ key: 'sync-issues', label: 'Sync issues', count: exceptionCounts.syncIssues, countLabel: 'open' }]
      : []),
  ]
  const active = tabs.find((tab) => tab.key === params.get('tab'))?.key ?? 'exceptions'

  return (
    <div className="space-y-4">
      {tabs.length > 1 && (
        <div className="flex gap-1 border-b border-slate-200">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setParams(tab.key === 'exceptions' ? {} : { tab: tab.key }, { replace: true })}
              className={`-mb-px border-b-2 px-4 py-2 text-sm font-medium ${
                active === tab.key
                  ? 'border-emerald-600 text-emerald-700'
                  : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              {tab.label}
              <CountBadge count={tab.count} label={tab.countLabel} className="ml-2" />
            </button>
          ))}
        </div>
      )}
      {active === 'sync-issues' ? <SyncIssuesSection /> : <ExceptionsList />}
    </div>
  )
}

/** Every exception (issue, special request) on the loans the user can see, newest first.
 * Delete here; add and edit them from the Exceptions button on a loan's page. */
function ExceptionsList() {
  const [items, setItems] = useState([])
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  // id of the exception being deleted
  const [deleting, setDeleting] = useState(null)
  const [emailsOpen, setEmailsOpen] = useState(false)
  const closeEmails = useCallback(() => setEmailsOpen(false), [])

  async function remove(item) {
    if (!window.confirm('Delete this exception?')) return
    setDeleting(item.id)
    setError('')
    try {
      await deleteException(item.loan, item.id)
      setItems((list) => list.filter((x) => x.id !== item.id))
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setDeleting(null)
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => setSearch(query.trim()), 300)
    return () => clearTimeout(timer)
  }, [query])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    fetchAllExceptions({ q: search })
      .then((data) => !cancelled && setItems(data ?? []))
      .catch((err) => !cancelled && setError(errorMessage(err)))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [search])

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-slate-900">Exceptions</h2>
        <div className="flex w-full items-center gap-2 sm:w-auto">
          <div className="relative min-w-0 flex-1 sm:w-72 sm:flex-none">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search loan or exception"
              aria-label="Search exceptions"
              className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm focus:border-emerald-400 focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => setEmailsOpen(true)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            <Mail className="h-4 w-4" />
            Emails
          </button>
        </div>
      </div>

      {emailsOpen && <ExceptionEmailsModal onClose={closeEmails} />}

      {error && <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      {loading && items.length === 0 ? (
        <p className="mt-4 text-sm text-slate-500">Loading exceptions…</p>
      ) : items.length === 0 ? (
        <div className="mt-4 flex flex-col items-center rounded-xl border border-dashed border-slate-300 px-6 py-14 text-center">
          <AlertTriangle className="h-8 w-8 text-slate-300" />
          <p className="mt-3 text-sm font-semibold text-slate-900">
            {search ? 'No exceptions match this search' : 'No exceptions yet'}
          </p>
          {!search && (
            <p className="mt-1 max-w-sm text-sm text-slate-500">
              Add an issue or special request from the Exceptions button on a loan's page and it shows up here.
            </p>
          )}
        </div>
      ) : (
        <div className={`mt-4 overflow-x-auto ${loading ? 'opacity-60' : ''}`}>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-left text-xs font-medium text-slate-500">
                <th className="px-3 py-2 font-medium">Loan</th>
                <th className="px-3 py-2 font-medium">Exception</th>
                <th className="px-3 py-2 font-medium">Status</th>
                <th className="px-3 py-2 font-medium">Added</th>
                <th className="px-3 py-2"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item) => (
                <tr key={item.id} className="align-top">
                  <td className="whitespace-nowrap px-3 py-3">
                    <Link to={`/admin/loans/${item.loan}#exceptions`} className="text-emerald-700 hover:underline">
                      {item.loan_number && <span className="tabular-nums">{item.loan_number}</span>}
                      {item.loan_number && item.loan_name !== item.loan_number && ' · '}
                      {item.loan_name !== item.loan_number && item.loan_name}
                    </Link>
                  </td>
                  <td className="min-w-[16rem] max-w-xl whitespace-pre-wrap break-words px-3 py-3 text-slate-800">
                    {item.body}
                  </td>
                  <td className="px-3 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        item.status === 'resolved' ? 'bg-slate-100 text-slate-500' : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {item.status === 'resolved' ? 'Resolved' : 'Pending'}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-xs text-slate-500">
                    <p className="font-semibold text-slate-700">{item.author?.full_name || 'Former user'}</p>
                    <p>{formatDate(item.created_at, true)}</p>
                  </td>
                  <td className="px-3 py-3 text-right">
                    {item.can_edit && (
                      <button
                        type="button"
                        disabled={deleting === item.id}
                        onClick={() => remove(item)}
                        aria-label="Delete exception"
                        title="Delete"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-red-600 disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
