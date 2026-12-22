import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, RefreshCw, Search } from 'lucide-react'
import { confirmMakeBroker, makeBroker } from '../../api/admin'
import { confirmSwitchBroker, fetchSyncIssues, resolveSyncIssue, switchBroker } from '../../api/syncIssues'
import { useAuth } from '../../common/auth/AuthContext'
import { errorMessage } from '../../utils/errors'
import { formatDate } from '../../utils/format'

const STATUSES = [
  { value: 'open', label: 'Open' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'all', label: 'All' },
]

/**
 * Sync issues tab: opportunities that couldn't become loans, and broker emails that couldn't be
 * linked. Issues close by themselves once a later sync no longer hits them; "Resolve" closes one by hand.
 */
export default function SyncIssuesSection() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'admin'
  const [items, setItems] = useState([])
  const [status, setStatus] = useState('open')
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  // id of the issue being resolved
  const [resolving, setResolving] = useState(null)
  const [reload, setReload] = useState(0)

  async function resolve(item) {
    setResolving(item.id)
    setError('')
    try {
      await resolveSyncIssue(item.id)
      setReload((n) => n + 1)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setResolving(null)
    }
  }

  async function promote(item) {
    const { id, name, broker_name: brokerName } = item.promotable_user
    if (!confirmMakeBroker(name, brokerName)) return
    setResolving(item.id)
    setError('')
    try {
      await makeBroker(id)
      setReload((n) => n + 1)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setResolving(null)
    }
  }

  async function switchTo(item) {
    if (!confirmSwitchBroker(item.broker_switch)) return
    setResolving(item.id)
    setError('')
    try {
      await switchBroker(item.id)
      setReload((n) => n + 1)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setResolving(null)
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => setSearch(query.trim()), 300)
    return () => clearTimeout(timer)
  }, [query])

  useEffect(() => {
    if (!isAdmin) return
    let cancelled = false
    setLoading(true)
    setError('')
    fetchSyncIssues({ status, q: search })
      .then((data) => !cancelled && setItems(data ?? []))
      .catch((err) => !cancelled && setError(errorMessage(err)))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [status, search, reload, isAdmin])

  if (!isAdmin) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
        <p className="text-sm text-slate-500">Only admins can view sync issues.</p>
      </div>
    )
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
          {STATUSES.map((s) => (
            <button
              key={s.value}
              type="button"
              onClick={() => setStatus(s.value)}
              className={`rounded-md px-3 py-1 text-sm font-medium ${
                status === s.value ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search message or opportunity id"
            aria-label="Search sync issues"
            className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm focus:border-emerald-400 focus:outline-none"
          />
        </div>
      </div>

      {error && <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      {loading && items.length === 0 ? (
        <p className="mt-4 text-sm text-slate-500">Loading sync issues…</p>
      ) : items.length === 0 ? (
        <div className="mt-4 flex flex-col items-center rounded-xl border border-dashed border-slate-300 px-6 py-14 text-center">
          <RefreshCw className="h-8 w-8 text-slate-300" />
          <p className="mt-3 text-sm font-semibold text-slate-900">
            {search ? 'No sync issues match this search' : status === 'open' ? 'No open sync issues' : 'No sync issues'}
          </p>
          {!search && status === 'open' && (
            <p className="mt-1 max-w-sm text-sm text-slate-500">
              Problems turning CRM opportunities into loans, or linking brokers, show up here.
            </p>
          )}
        </div>
      ) : (
        <div className={`mt-4 overflow-x-auto ${loading ? 'opacity-60' : ''}`}>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-left text-xs font-medium text-slate-500">
                <th className="px-3 py-2 font-medium">Opportunity</th>
                <th className="px-3 py-2 font-medium">Problem</th>
                <th className="px-3 py-2 font-medium">Found</th>
                <th className="px-3 py-2"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item) => (
                <tr key={item.id} className="align-top">
                  <td className="whitespace-nowrap px-3 py-3">
                    <p className="font-medium text-slate-800">{item.opportunity_name || 'Unnamed opportunity'}</p>
                    {item.loan ? (
                      <Link to={`/admin/loans/${item.loan}`} className="text-xs text-emerald-700 hover:underline">
                        {item.loan_number || `Loan ${item.loan}`}
                      </Link>
                    ) : (
                      <p className="text-xs text-slate-400">No loan yet</p>
                    )}
                  </td>
                  <td className="min-w-[16rem] max-w-xl break-words px-3 py-3">
                    <p className="font-medium text-slate-800">{item.kind_label}</p>
                    <p className="text-slate-600">{item.message}</p>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-xs text-slate-500">
                    <p>{formatDate(item.created_at, true)}</p>
                    {item.resolved_at && <p className="text-emerald-700">Resolved {formatDate(item.resolved_at, true)}</p>}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-right">
                    {item.promotable_user && (
                      <button
                        type="button"
                        disabled={resolving === item.id}
                        onClick={() => promote(item)}
                        className="mr-1 inline-flex items-center rounded-md bg-emerald-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                      >
                        Make broker
                      </button>
                    )}
                    {item.broker_switch && (
                      <button
                        type="button"
                        disabled={resolving === item.id}
                        onClick={() => switchTo(item)}
                        className="mr-1 inline-flex items-center rounded-md bg-emerald-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                      >
                        Switch broker
                      </button>
                    )}
                    {!item.resolved_at && (
                      <button
                        type="button"
                        disabled={resolving === item.id}
                        onClick={() => resolve(item)}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-emerald-700 disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Resolve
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
