import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, RefreshCw, Search } from 'lucide-react'
import { confirmMakeBroker, createLoanFromOpportunity, makeBroker } from '../../api/admin'
import { notifyCountsChanged } from '../../api/exceptions'
import { confirmSwitchBroker, fetchSyncIssues, resolveSyncIssue, switchBroker } from '../../api/syncIssues'
import { useAuth } from '../../common/auth/AuthContext'
import { errorMessage } from '../../utils/errors'
import { formatDate } from '../../utils/format'
import { LoanModal } from './LoansSection'

const STATUSES = [
  { value: 'open', label: 'Open' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'all', label: 'All' },
]

// The Pipeline page showing just this opportunity. Loans only come from the 02 Processing pipeline.
function pipelineLink(name) {
  return `/admin/pipeline?${new URLSearchParams({ pipeline: '02 Processing', search: name })}`
}

// Problems with the contact's email: fixed in GHL, then converted here. Converting fetches the
// latest contact from GHL, which an opportunity update alone doesn't do.
const CONVERTIBLE_KINDS = ['no_contact_email', 'contact_email_conflict']
const CONVERT_STEP = 'Come back here and click "Convert to loan". The loan is created and this issue closes.'

/** What an admin should do about an open issue, as steps in order. Keyed by SyncIssue.Kind. */
function fixSteps(item) {
  switch (item.kind) {
    case 'no_contact':
      return [
        'Open this opportunity in GHL.',
        "Add the borrower as its contact. The contact needs the borrower's email.",
        'Save. The loan is created and this issue closes by itself, usually within a few minutes.',
      ]
    case 'no_contact_email':
      return [
        'Open this opportunity in GHL and go to its contact.',
        "Add the borrower's email to the contact and save.",
        CONVERT_STEP,
      ]
    case 'contact_email_conflict':
      return [
        "The contact's email is already used by a staff login, so it can't be a borrower too.",
        "In GHL, change the contact's email to the borrower's own email and save.",
        CONVERT_STEP,
      ]
    case 'broker_email_conflict':
      return item.promotable_user
        ? [
            `If ${item.promotable_user.name} really is a broker, click "Make broker".`,
            'If not, correct the broker email on the opportunity in GHL and save. This issue then closes by itself.',
          ]
        : [
            'Check the broker email on the opportunity in GHL. It has to be the broker\'s own email, not a staff login.',
            'Correct it, or clear it if there is no broker, and save. This issue then closes by itself.',
          ]
    case 'broker_mismatch':
      return [
        ...(item.broker_switch
          ? [`If GHL is right, click "Switch broker" to move the borrower to ${item.broker_switch.new_broker_email}.`]
          : []),
        'If the current broker is right, correct the broker email on the opportunity in GHL and save. This issue then closes by itself.',
      ]
    default:
      return []
  }
}

function HowToFix({ item }) {
  const steps = fixSteps(item)
  if (item.resolved_at || steps.length === 0) return null
  return (
    <details className="mt-2">
      <summary className="cursor-pointer text-xs font-semibold text-emerald-700 hover:underline">How to fix</summary>
      <div className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
        <ol className="list-decimal space-y-1 pl-4">
          {steps.map((step) => <li key={step}>{step}</li>)}
        </ol>
        <p className="mt-2 text-slate-500">
          &ldquo;Resolve&rdquo; only closes this issue. It doesn&rsquo;t fix the problem, so the issue can come back.
        </p>
      </div>
    </details>
  )
}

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
  // id of the loan open in the modal
  const [openLoan, setOpenLoan] = useState(null)

  // reload goes up after every action that can close an issue, so the badges update too
  useEffect(() => {
    if (reload > 0) notifyCountsChanged()
  }, [reload])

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

  async function convert(item) {
    const name = item.opportunity_name || 'this opportunity'
    if (!window.confirm(`Create a loan from ${name}?\n\nThe contact's email must already be fixed in GHL. A borrower login is created for it if there isn't one.`)) return
    setResolving(item.id)
    setError('')
    try {
      const data = await createLoanFromOpportunity(item.opportunity_id)
      setReload((n) => n + 1)
      setOpenLoan(data.loan.id)
    } catch (err) {
      // This endpoint reports failures as { error: "..." }
      setError(err.data?.error || errorMessage(err))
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
      {openLoan && (
        <LoanModal
          key={openLoan}
          loanId={openLoan}
          onClose={() => setOpenLoan(null)}
          onSaved={() => setReload((n) => n + 1)}
        />
      )}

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
                  <td className="min-w-[12rem] max-w-xs break-words px-3 py-3">
                    {item.opportunity_name ? (
                      <Link
                        to={pipelineLink(item.opportunity_name)}
                        title="View in Pipeline"
                        className="block font-medium text-slate-800 hover:text-emerald-700 hover:underline"
                      >
                        {item.opportunity_name}
                      </Link>
                    ) : (
                      <p className="font-medium text-slate-800">Unnamed opportunity</p>
                    )}
                    {item.loan ? (
                      <button
                        type="button"
                        onClick={() => setOpenLoan(item.loan)}
                        title="Open loan"
                        className="text-xs text-emerald-700 hover:underline"
                      >
                        {item.loan_number || `Loan ${item.loan}`}
                      </button>
                    ) : (
                      <p className="text-xs text-slate-400">No loan yet</p>
                    )}
                  </td>
                  <td className="min-w-[16rem] max-w-xl break-words px-3 py-3">
                    <p className="font-medium text-slate-800">{item.kind_label}</p>
                    <p className="text-slate-600">{item.message}</p>
                    <HowToFix item={item} />
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-xs text-slate-500">
                    <p>{formatDate(item.created_at, true)}</p>
                    {item.resolved_at && <p className="text-emerald-700">Resolved {formatDate(item.resolved_at, true)}</p>}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-right">
                    {!item.resolved_at && !item.loan && CONVERTIBLE_KINDS.includes(item.kind) && (
                      <button
                        type="button"
                        disabled={resolving === item.id}
                        onClick={() => convert(item)}
                        className="mr-1 inline-flex items-center rounded-md bg-emerald-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                      >
                        {resolving === item.id ? 'Working…' : 'Convert to loan'}
                      </button>
                    )}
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
