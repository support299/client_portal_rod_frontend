import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle, CheckCircle2, ExternalLink, Eye, KeyRound, MessageSquare, Pencil, Search, X,
} from 'lucide-react'
import {
  fetchLoan,
  fetchLoanPage,
  fetchLoanStages,
  fetchLoans,
  fetchOpportunityFilters,
  fetchUsers,
  updateLoan,
  updateOpportunity,
} from '../../api/admin'
import { fetchLoanChat } from '../../api/chats'
import { useAuth } from '../../common/auth/AuthContext'
import { useDialog } from '../../hooks/useDialog'
import { money } from '../../utils/draws'
import { errorMessage } from '../../utils/errors'
import { currency, formatDate, timeAgo } from '../../utils/format'
import LoanDocuments from './LoanDocuments'
import LoanDraws, { staffActionStatuses } from './LoanDraws'
import { BorrowerRow, CopyButton, officersOf, personName } from './LoanInfo'
import RequestAccessModal from './RequestAccessModal'
import TeamPicker from './TeamPicker'

const PAGE_SIZE = 25

// The readable file number, falling back to the id for loans numbered before it existed
const loanNumber = (loan) => loan.loan_number || `Loan #${loan.id}`

// The deal's GHL status; by default lost and abandoned deals stay out of the list
const DEAL_STATUS_OPTIONS = [
  { value: 'open,won', label: 'Active (open & won)' },
  { value: 'open', label: 'Open' },
  { value: 'won', label: 'Won' },
  { value: 'lost', label: 'Lost' },
  { value: 'abandoned', label: 'Abandoned' },
  { value: 'all', label: 'All deals' },
]
const DEFAULT_DEAL_STATUS = DEAL_STATUS_OPTIONS[0].value

function formatAmount(value) {
  const amount = Number(value)
  return amount ? currency.format(amount) : null
}

export function StatusBadge({ loan }) {
  return (
    <span className="whitespace-nowrap rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
      {loan.status_label || loan.stage_name || loan.status}
    </span>
  )
}

// Alert under the borrower (the contact, not the loan) when they have no password and were never
// sent an invitation. An invitation that expired is no alert: they can ask for another at login.
function NotInvitedBadge({ borrower }) {
  if (borrower?.password_status !== 'not_invited') return null
  return (
    <span
      title="This borrower hasn't set a password and was never invited. Open the loan to send the invitation."
      className="mt-1 inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800"
    >
      <AlertTriangle className="h-3 w-3" />
      Not invited
    </span>
  )
}

const inputClass =
  'mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-emerald-400 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500'

// Asked before closing an edit form that has unsaved changes
export const confirmDiscard = () => window.confirm('Discard your unsaved changes to this loan?')

// [shown, show]: a "Loan updated" confirmation that hides itself after a few seconds
export function useSavedNotice() {
  const [shown, setShown] = useState(false)
  useEffect(() => {
    if (!shown) return
    const timer = setTimeout(() => setShown(false), 4000)
    return () => clearTimeout(timer)
  }, [shown])
  return [shown, useCallback(() => setShown(true), [])]
}

export function SavedNotice({ className = '' }) {
  return (
    <p role="status" className={`flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-700 ${className}`}>
      <CheckCircle2 className="h-4 w-4" />
      Loan updated.
    </p>
  )
}

// The officer who is the opportunity's assigned user in GHL; the API lists them first
function ghlAssigneeOf(loan) {
  return officersOf(loan).find((o) => o.is_ghl_assignee)
}

function GhlBadge() {
  return (
    <span className="ml-1.5 inline-flex items-center rounded-full bg-indigo-100 px-1.5 py-0.5 align-middle text-[10px] font-semibold text-indigo-700">
      Main · GHL
    </span>
  )
}

function formFromLoan(loan) {
  return {
    name: loan.name ?? '',
    loan_amount: loan.loan_amount ?? '',
    opportunity_status: loan.opportunity_status ?? '',
    pipeline_stage_id: loan.pipeline_stage_id ?? '',
    expected_close_date: loan.expected_close_date ?? '',
    source: loan.source ?? '',
    loan_officers: officersOf(loan).map((u) => String(u.id)).sort(),
    // The main team member is the opportunity's assigned user in GHL
    main_officer: String(ghlAssigneeOf(loan)?.id ?? ''),
  }
}

// A key for <EditLoanForm>: changes when the saved loan's editable values do, so the form starts
// again from what was saved
export const loanFormKey = (loan) => JSON.stringify(formFromLoan(loan))

/**
 * The loan's details as a form, always open: the fields the GHL opportunity update accepts (the
 * pipeline itself can't be changed here) and the team. Cancel and Review Changes wake up once
 * something changes; Cancel puts the saved values back. Nothing is saved until the review is accepted.
 * readOnly (view-only access): every control is disabled. canReassign false: the team is shown but
 * can't be changed. onDirtyChange(bool): whether there are unsaved changes, so the parent can ask
 * before they are lost. Render it with key={loanFormKey(loan)} so a save resets it.
 */
export function EditLoanForm({ loan, stages, canReassign, readOnly = false, onCancel, onSaved, onSavingChange, onDirtyChange }) {
  const [original] = useState(() => formFromLoan(loan))
  const [form, setForm] = useState(original)
  const [statuses, setStatuses] = useState([])
  const [sources, setSources] = useState([])
  // Everyone the team picker has loaded, plus the current team (even if no longer active), by id
  const [people, setPeople] = useState(() => Object.fromEntries(officersOf(loan).map((u) => [String(u.id), u])))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [reviewing, setReviewing] = useState(false)

  // Opportunity status options
  useEffect(() => {
    let cancelled = false
    fetchOpportunityFilters()
      .then((data) => {
        if (cancelled) return
        setStatuses(data?.statuses ?? [])
        setSources(data?.sources ?? [])
      })
      .catch(() => !cancelled && setError('Could not load status options.'))
    return () => {
      cancelled = true
    }
  }, [])

  // The team picker searches staff itself; remember who it found so chips and the review can name them
  const rememberPeople = useCallback((users) => {
    setPeople((known) => {
      const fresh = users.filter((u) => !known[String(u.id)])
      return fresh.length ? { ...known, ...Object.fromEntries(fresh.map((u) => [String(u.id), u])) } : known
    })
  }, [])

  function handleChange(e) {
    const { name, value } = e.target
    setForm((f) => ({ ...f, [name]: value }))
  }

  function toggleOfficer(id) {
    setForm((f) => ({
      ...f,
      loan_officers: f.loan_officers.includes(id)
        ? f.loan_officers.filter((x) => x !== id)
        : [...f.loan_officers, id].sort(),
    }))
  }

  // Making someone main also adds them to the team
  function makeMain(id) {
    setForm((f) => ({
      ...f,
      main_officer: id,
      loan_officers: f.loan_officers.includes(id) ? f.loan_officers : [...f.loan_officers, id].sort(),
    }))
  }

  const personLabel = (id) => {
    const match = people[String(id)]
    return match ? personName(match) : `User #${id}`
  }
  const officersLabel = (ids) => (ids.length ? ids.map(personLabel).join(', ') : 'Unassigned')
  const fieldDisplay = {
    name: ['Name', (v) => v || '—'],
    loan_amount: ['Loan amount', (v) => formatAmount(v) || '$0'],
    opportunity_status: ['Opportunity status', (v) => statuses.find((s) => s.value === v)?.label ?? (v || '—')],
    pipeline_stage_id: ['Stage', (v) => stages.find((s) => s.id === v)?.name ?? (v || '—')],
    expected_close_date: ['Expected close', (v) => formatDate(v) || 'Not set'],
    source: ['Lead source', (v) => v || '—'],
    loan_officers: ['Team', officersLabel],
    main_officer: ['Main (assigned in GHL)', (v) => (v ? personLabel(v) : 'None')],
  }
  const adminOnly = ['loan_officers', 'main_officer']
  // What the admin is about to change, shown on the review step
  const changes = Object.entries(fieldDisplay)
    .filter(([key]) => (!adminOnly.includes(key) || canReassign) && String(form[key]) !== String(original[key]))
    .map(([key, [label, show]]) => ({ key, label, from: show(original[key]), to: show(form[key]) }))

  const dirty = changes.length > 0
  useEffect(() => {
    onDirtyChange?.(dirty)
  }, [dirty, onDirtyChange])

  function handleReview(e) {
    e.preventDefault()
    if (!dirty || readOnly) return
    setError('')
    setReviewing(true)
  }

  function handleCancel() {
    setForm(original)
    setError('')
    onCancel?.()
  }

  async function handleAccept() {
    const changed = (key) => changes.some((c) => c.key === key)
    // Everything GHL accepts goes through the opportunity update; the team lives on the loan,
    // and the loan update pushes the main member to GHL as the assigned user
    const opportunityPayload = {}
    if (changed('name')) opportunityPayload.name = form.name
    if (changed('loan_amount')) opportunityPayload.monetary_value = form.loan_amount === '' ? '0' : String(form.loan_amount)
    if (changed('opportunity_status')) opportunityPayload.status = form.opportunity_status
    if (changed('pipeline_stage_id')) opportunityPayload.pipeline_stage_id = form.pipeline_stage_id
    if (changed('expected_close_date')) opportunityPayload.expected_close_date = form.expected_close_date || null
    if (changed('source')) opportunityPayload.source = form.source.trim()
    const loanPayload = {}
    if (changed('loan_officers')) loanPayload.loan_officers = form.loan_officers.map(Number)
    if (changed('main_officer')) loanPayload.main_officer = Number(form.main_officer)

    setSaving(true)
    onSavingChange?.(true)
    setError('')
    let opportunitySaved = false
    try {
      if (Object.keys(opportunityPayload).length) {
        await updateOpportunity(loan.opportunity, opportunityPayload)
        opportunitySaved = true
      }
      const saved = Object.keys(loanPayload).length
        ? await updateLoan(loan.id, loanPayload)
        : await fetchLoan(loan.id)
      onSaved(saved)
    } catch (err) {
      const prefix = opportunitySaved ? 'The opportunity changes were saved, but the team was not: ' : ''
      setError(prefix + errorMessage(err))
    } finally {
      setSaving(false)
      onSavingChange?.(false)
    }
  }

  if (reviewing) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-slate-600">Review your changes. Nothing is saved until you accept.</p>
        {changes.length === 0 ? (
          <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">No changes were made.</p>
        ) : (
          <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
            {changes.map((c) => (
              <li key={c.key} className="grid grid-cols-1 gap-1 px-4 py-3 text-sm sm:grid-cols-3 sm:gap-3">
                <span className="font-medium text-slate-500">{c.label}</span>
                <span className="text-slate-400 line-through">{c.from}</span>
                <span className="font-semibold text-slate-900">{c.to}</span>
              </li>
            ))}
          </ul>
        )}

        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => setReviewing(false)}
            disabled={saving}
            className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-60"
          >
            Back to edit
          </button>
          <button
            type="button"
            onClick={handleAccept}
            disabled={saving || changes.length === 0}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {saving ? 'Saving…' : 'Accept & Save'}
          </button>
        </div>
      </div>
    )
  }

  return (
    <form onSubmit={handleReview}>
      {/* A disabled fieldset disables every control inside it, the team picker's too */}
      <fieldset disabled={readOnly} className="min-w-0 space-y-4">
      <div>
        <label htmlFor="loan-name" className="text-xs font-medium text-slate-500">Name</label>
        <input id="loan-name" name="name" value={form.name} onChange={handleChange} className={inputClass} />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="loan-stage" className="text-xs font-medium text-slate-500">Stage</label>
          <select id="loan-stage" name="pipeline_stage_id" value={form.pipeline_stage_id} onChange={handleChange} className={inputClass}>
            {/* Without this a loan with no stage would look like it's in the first one */}
            {!stages.some((s) => s.id === form.pipeline_stage_id) && (
              <option value={form.pipeline_stage_id} disabled>Not set: choose a stage</option>
            )}
            {stages.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="loan-opp-status" className="text-xs font-medium text-slate-500">Opportunity Status</label>
          <select
            id="loan-opp-status"
            name="opportunity_status"
            value={form.opportunity_status}
            onChange={handleChange}
            className={inputClass}
          >
            {!statuses.some((s) => s.value === form.opportunity_status) && (
              <option value={form.opportunity_status} disabled>{statuses.length ? 'Not set: choose a status' : 'Loading…'}</option>
            )}
            {statuses.map((s) => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="loan-amount" className="text-xs font-medium text-slate-500">Loan Amount ($)</label>
          <input
            id="loan-amount"
            name="loan_amount"
            type="number"
            min="0"
            step="0.01"
            value={form.loan_amount}
            onChange={handleChange}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="loan-close" className="text-xs font-medium text-slate-500">Expected Close Date</label>
          <input
            id="loan-close"
            name="expected_close_date"
            type="date"
            value={form.expected_close_date}
            onChange={handleChange}
            className={inputClass}
          />
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="loan-source" className="text-xs font-medium text-slate-500">Lead Source</label>
          <input
            id="loan-source"
            name="source"
            list="loan-sources"
            value={form.source}
            onChange={handleChange}
            placeholder="Pick one or type a new source"
            className={inputClass}
          />
          <datalist id="loan-sources">
            {sources.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </div>
      </div>
      {/* Only admins change the team (the API refuses others): everyone else sees it disabled */}
      <fieldset disabled={!canReassign} className="min-w-0 rounded-lg border border-slate-200 p-4">
        <legend className="px-1 text-xs font-semibold text-slate-500">
          Team ({form.loan_officers.length})
        </legend>
        <p className="mb-3 text-xs text-slate-500">
          {canReassign
            ? 'The main member is the assigned user in GHL. Only members with a GHL user can be main; to remove the main member, make someone else main first.'
            : 'Only admins can change the team.'}
        </p>
        <TeamPicker
          selected={form.loan_officers}
          main={form.main_officer}
          people={people}
          onToggle={toggleOfficer}
          onMakeMain={makeMain}
          onSeen={rememberPeople}
        />
      </fieldset>
      </fieldset>

      {error && <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      {readOnly ? (
        <p className="mt-4 flex items-center gap-1.5 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">
          <Eye className="h-4 w-4 text-slate-400" />
          You have view-only access to this loan.
        </p>
      ) : (
        <div className="mt-4 flex items-center justify-end gap-2 pt-2">
          {dirty && <span className="mr-auto text-xs text-slate-500">Unsaved changes</span>}
          <button
            type="button"
            onClick={handleCancel}
            disabled={!dirty}
            className="rounded-lg px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:text-slate-300 disabled:hover:bg-transparent"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!dirty}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
          >
            Review Changes
          </button>
        </div>
      )}
    </form>
  )
}

const panelTabs = [
  { id: 'details', label: 'Details' },
  { id: 'documents', label: 'Documents', countLabel: 'need action' },
  { id: 'draws', label: 'Draws', countLabel: 'waiting on staff' },
]

// Quiet text buttons for the modal's header actions
const headerButton =
  'flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-semibold text-slate-600 hover:bg-slate-100'

// Draws waiting on staff, from the loan page call
const drawsNeedingAction = (draws) => (draws ?? []).filter((d) => staffActionStatuses.includes(d.status)).length
// Document requests not yet complete, from the loan page call
const requestsNeedingAction = (requests) => (requests ?? []).filter((r) => r.status !== 'uploaded').length

// The outline of the modal while the loan loads
function PanelSkeleton() {
  const bar = 'animate-pulse rounded bg-slate-100'
  return (
    <div aria-hidden="true" className="space-y-5 p-5 sm:p-6">
      <div className={`${bar} h-5 w-1/2`} />
      <div className="flex gap-2">
        <div className={`${bar} h-5 w-24 rounded-full`} />
        <div className={`${bar} h-5 w-20`} />
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="space-y-1.5">
            <div className={`${bar} h-3 w-16`} />
            <div className={`${bar} h-4 w-24`} />
          </div>
        ))}
      </div>
      <div className="space-y-3 border-t border-slate-100 pt-5">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className={`${bar} h-4 w-full`} />
        ))}
      </div>
    </div>
  )
}

/**
 * One loan in a modal, opened by id from the loan list or elsewhere (e.g. a loan's chat on
 * Messages). It loads from the loan page call, so it shows what the full page shows.
 * The Details tab is the loan's form, always open (view-only access shows it disabled).
 * initialTab: 'details', 'documents' or 'draws'.
 * onSaved(loan): told about a saved edit, e.g. to update a list row.
 * showChat: offer the Loan chat button (off where the chat is already open).
 */
export function LoanModal({ loanId, onClose, initialTab = 'details', onSaved, showChat = true }) {
  const [loan, setLoan] = useState(null)
  const [page, setPage] = useState(null)
  const [error, setError] = useState('')
  const [accessDenied, setAccessDenied] = useState(false)
  const [tab, setTab] = useState(initialTab)
  const [saving, setSaving] = useState(false)
  // The Details form has changes that aren't saved yet
  const [dirty, setDirty] = useState(false)
  // Bumped to start the form again from the saved values (after its changes are discarded)
  const [formReset, setFormReset] = useState(0)
  const [saved, showSaved] = useSavedNotice()
  const [counts, setCounts] = useState({ documents: 0, draws: 0 })
  const [chatError, setChatError] = useState('')
  const { user } = useAuth()
  const navigate = useNavigate()
  const dialogRef = useRef(null)

  useEffect(() => {
    let cancelled = false
    fetchLoanPage(loanId)
      .then((data) => {
        if (cancelled) return
        setLoan(data.loan)
        setPage({
          stages: Array.isArray(data.stages) ? data.stages : [],
          draws: { draws: data.draws, summary: data.draw_summary },
          documents: { requests: data.document_requests, documents: data.documents, types: data.document_types },
        })
        setCounts({ documents: requestsNeedingAction(data.document_requests), draws: drawsNeedingAction(data.draws) })
      })
      .catch((err) => {
        if (cancelled) return
        if (err.status === 403 && err.data?.code === 'loan_access_required') setAccessDenied(true)
        else setError(errorMessage(err))
      })
    return () => {
      cancelled = true
    }
  }, [loanId])

  const readOnly = Boolean(loan?.read_only)

  // Leaving throws away unsaved changes, so ask first; never while a save is running
  const mayLeave = () => !saving && (!dirty || confirmDiscard())

  function handleSaved(updated) {
    setLoan(updated)
    setDirty(false)
    onSaved?.(updated)
    showSaved()
  }

  function requestClose() {
    if (mayLeave()) onClose()
  }

  // The form stays mounted while another tab shows, so its changes would wait unseen: ask first
  function selectTab(id) {
    if (id === tab) return
    if (tab === 'details' && dirty && !confirmDiscard()) return
    if (tab === 'details' && dirty) setFormReset((n) => n + 1)
    setTab(id)
  }

  useDialog(dialogRef, requestClose)

  // The tabs keep their counts current as staff work through the requests and draws
  const setDocumentCount = useCallback((n) => setCounts((c) => (c.documents === n ? c : { ...c, documents: n })), [])
  const setDrawCount = useCallback((n) => setCounts((c) => (c.draws === n ? c : { ...c, draws: n })), [])

  async function openChat() {
    if (!mayLeave()) return
    setChatError('')
    try {
      const chat = await fetchLoanChat(loan.id)
      navigate(`/admin/notes?chat=${chat.id}`)
      onClose()
    } catch (err) {
      setChatError(errorMessage(err))
    }
  }

  const title = loan ? loan.name || loanNumber(loan) : 'Loan'
  const borrower = loan?.borrower
  const facts = loan
    ? [
        ['Loan amount', money(loan.loan_amount)],
        ['Borrower', personName(borrower) || '—'],
        ['Expected close', formatDate(loan.expected_close_date) || '—'],
        ['Holdback', money(loan.holdback_amount)],
      ]
    : []

  const closeButton = (
    <button
      type="button"
      onClick={requestClose}
      aria-label="Close"
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100"
    >
      <X className="h-4 w-4" />
    </button>
  )

  return (
    // Full screen on phones, a centered panel from sm up
    <div className="fixed inset-0 z-50 flex items-stretch justify-center bg-slate-900/60 sm:items-center sm:p-4" onClick={requestClose}>
      <aside
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        aria-busy={!loan && !error && !accessDenied}
        className="flex h-full w-full flex-col overflow-hidden bg-white shadow-xl outline-none sm:h-auto sm:max-h-[90vh] sm:max-w-3xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {!loan ? (
          error || accessDenied ? (
            <div className="flex items-start justify-between gap-3 p-5 text-sm sm:p-6">
              {accessDenied ? (
                <div>
                  <p className="font-semibold text-slate-900">You&apos;re not on this loan&apos;s team.</p>
                  <Link to={`/admin/loans/${loanId}`} onClick={onClose} className="mt-1 inline-block font-semibold text-emerald-700 hover:underline">
                    Request access
                  </Link>
                </div>
              ) : (
                <p className="text-red-600">{error}</p>
              )}
              {closeButton}
            </div>
          ) : (
            <div className="relative">
              <div className="absolute right-4 top-4">{closeButton}</div>
              <PanelSkeleton />
              <span className="sr-only">Loading loan…</span>
            </div>
          )
        ) : (
          <>
            <div className="border-b border-slate-200 p-5 sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-base font-semibold text-slate-900">{title}</h2>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <StatusBadge loan={loan} />
                    <span className="inline-flex items-center font-medium tabular-nums text-slate-600">
                      {loanNumber(loan)}
                      <CopyButton value={loanNumber(loan)} label="loan number" />
                    </span>
                    {readOnly && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 font-semibold text-amber-700">
                        <Eye className="h-3 w-3" />
                        Read-only
                      </span>
                    )}
                  </div>
                </div>
                {closeButton}
              </div>

              <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
                {facts.map(([label, value]) => (
                  <div key={label} className="min-w-0">
                    <dt className="text-xs text-slate-400">{label}</dt>
                    <dd className="mt-0.5 truncate text-sm font-semibold tabular-nums text-slate-900" title={value}>{value}</dd>
                  </div>
                ))}
              </dl>

              <div className="-ml-2.5 mt-4 flex flex-wrap items-center gap-1">
                {borrower?.email && (
                  <span className="mr-1 flex min-w-0 items-center gap-0.5 border-r border-slate-200 pl-2.5 pr-2 text-sm">
                    <span className="min-w-0 break-all font-medium text-slate-700">{borrower.email}</span>
                    <CopyButton value={borrower.email} label="borrower email" />
                  </span>
                )}
                {showChat && (
                  <button type="button" onClick={openChat} className={headerButton}>
                    <MessageSquare className="h-3.5 w-3.5" />
                    Loan chat
                  </button>
                )}
                <Link
                  to={`/admin/loans/${loan.id}${tab === 'details' ? '' : `#${tab}`}`}
                  onClick={(e) => {
                    if (!mayLeave()) e.preventDefault()
                    else onClose()
                  }}
                  className={headerButton}
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Full page
                </Link>
              </div>
              {chatError && <p className="mt-3 text-sm text-red-600">{chatError}</p>}
              {saved && <SavedNotice className="mt-3" />}
            </div>

            <div role="tablist" aria-label="Loan sections" className="flex gap-1 overflow-x-auto border-b border-slate-200 px-5 sm:px-6">
                {panelTabs.map((t) => (
                  <button
                    key={t.id}
                    id={`loan-tab-${t.id}`}
                    type="button"
                    role="tab"
                    aria-selected={tab === t.id}
                    aria-controls={`loan-tabpanel-${t.id}`}
                    onClick={() => selectTab(t.id)}
                    className={`-mb-px flex shrink-0 items-center border-b-2 px-3 py-2.5 text-sm font-semibold ${
                      tab === t.id
                        ? 'border-emerald-600 text-emerald-700'
                        : 'border-transparent text-slate-500 hover:text-slate-700'
                    }`}
                  >
                    {t.label}
                    {counts[t.id] > 0 && (
                      <span
                        title={`${counts[t.id]} ${t.countLabel}`}
                        className="ml-1.5 rounded-full bg-amber-100 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-amber-800"
                      >
                        {counts[t.id]}
                        <span className="sr-only"> {t.countLabel}</span>
                      </span>
                    )}
                  </button>
                ))}
            </div>

            <div className="flex-1 overflow-y-auto p-5 sm:p-6">
              {/* The tabs stay mounted, so switching keeps their state (filters, open rows, fresh data) */}
              <div id="loan-tabpanel-details" role="tabpanel" aria-labelledby="loan-tab-details" hidden={tab !== 'details'} className="space-y-6">
                <EditLoanForm
                  key={`${loanFormKey(loan)}-${formReset}`}
                  loan={loan}
                  stages={page.stages}
                  canReassign={user?.role === 'admin'}
                  readOnly={readOnly}
                  onSavingChange={setSaving}
                  onDirtyChange={setDirty}
                  onSaved={handleSaved}
                />
                <section>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">Borrower</h3>
                  <BorrowerRow loan={loan} readOnly={readOnly} />
                </section>
                <p className="text-xs text-slate-500">
                  {[
                    loan.created_at && `Created ${formatDate(loan.created_at)}`,
                    loan.synced_at && `Synced from GHL ${timeAgo(loan.synced_at).toLowerCase()}`,
                  ].filter(Boolean).join(' · ')}
                  {(loan.created_at || loan.synced_at) && ' · '}
                  Address, application answers and other GHL fields are on the{' '}
                  <Link
                    to={`/admin/loans/${loan.id}#details`}
                    onClick={(e) => {
                      if (!mayLeave()) e.preventDefault()
                      else onClose()
                    }}
                    className="font-semibold text-emerald-700 hover:underline"
                  >
                    full loan page
                  </Link>
                  .
                </p>
              </div>
              <div id="loan-tabpanel-documents" role="tabpanel" aria-labelledby="loan-tab-documents" hidden={tab !== 'documents'}>
                <LoanDocuments loanId={loan.id} initial={page.documents} readOnly={readOnly} onOpenCountChange={setDocumentCount} />
              </div>
              <div id="loan-tabpanel-draws" role="tabpanel" aria-labelledby="loan-tab-draws" hidden={tab !== 'draws'}>
                <LoanDraws loanId={loan.id} initial={page.draws} readOnly={readOnly} onActionCountChange={setDrawCount} />
              </div>
            </div>
          </>
        )}
      </aside>
    </div>
  )
}

export default function LoansSection() {
  const [loans, setLoans] = useState([])
  const [count, setCount] = useState(0)
  const [page, setPage] = useState(1)
  // ?search= lets other sections (e.g. Borrowers) link to a filtered loan list
  const [searchParams] = useSearchParams()
  const initialSearch = searchParams.get('search') ?? ''
  const [query, setQuery] = useState(initialSearch)
  const [search, setSearch] = useState(initialSearch)
  const [status, setStatus] = useState('')
  const [dealStatus, setDealStatus] = useState(DEFAULT_DEAL_STATUS)
  const [officer, setOfficer] = useState('')
  const [staff, setStaff] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  // The loan whose pencil was clicked, edited in the loan modal
  const [editingId, setEditingId] = useState(null)
  // The Request access search, for staff who only see their own loans
  const [requestingAccess, setRequestingAccess] = useState(false)
  const [stages, setStages] = useState([])
  const { user } = useAuth()
  const navigate = useNavigate()
  const canReassign = user?.role === 'admin'

  const pageCount = Math.max(1, Math.ceil(count / PAGE_SIZE))

  // Rows open the loan's page; the pencil edits in the loan modal
  function openLoan(loan, mode = 'view') {
    if (mode === 'view') navigate(`/admin/loans/${loan.id}`)
    else setEditingId(loan.id)
  }

  // A loan's status is a stage of the loan pipeline; used by the status filter and the edit form
  useEffect(() => {
    fetchLoanStages()
      .then((data) => setStages(Array.isArray(data) ? data : []))
      .catch(() => setStages([]))
  }, [])

  // Team members for the assigned-user filter; staff who only see their own loans don't need it
  useEffect(() => {
    if (!canReassign) return
    let cancelled = false
    fetchUsers({ is_active: 'true', page_size: 100 })
      .then((data) => !cancelled && setStaff((data?.results ?? []).filter((u) => u.role !== 'borrower')))
      .catch(() => !cancelled && setStaff([]))
    return () => {
      cancelled = true
    }
  }, [canReassign])

  // Debounce the search box; a new search starts from the first page
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(query.trim())
      setPage(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [query])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    fetchLoans({
      search,
      status,
      opportunity_status: dealStatus === 'all' ? '' : dealStatus,
      loan_officer: officer,
      page,
      page_size: PAGE_SIZE,
    })
      .then((data) => {
        if (cancelled) return
        setLoans(data?.results ?? [])
        setCount(data?.count ?? 0)
      })
      .catch((err) => !cancelled && setError(err.message || 'Failed to load loans'))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [search, status, dealStatus, officer, page])

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search loan number, name or borrower email"
            className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm focus:border-emerald-400 focus:outline-none"
          />
        </div>
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value)
            setPage(1)
          }}
          aria-label="Filter by status"
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-emerald-400 focus:outline-none"
        >
          <option value="">All statuses</option>
          {stages.map(({ id, name }) => (
            <option key={id} value={id}>{name}</option>
          ))}
        </select>
        <select
          value={dealStatus}
          onChange={(e) => {
            setDealStatus(e.target.value)
            setPage(1)
          }}
          aria-label="Filter by deal status"
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-emerald-400 focus:outline-none"
        >
          {DEAL_STATUS_OPTIONS.map(({ value, label }) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
        {canReassign && (
          <select
            value={officer}
            onChange={(e) => {
              setOfficer(e.target.value)
              setPage(1)
            }}
            aria-label="Filter by assigned team member"
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-emerald-400 focus:outline-none"
          >
            <option value="">All team members</option>
            {staff.map((u) => (
              <option key={u.id} value={u.id}>
                {personName(u)}
                {u.role_label ? ` (${u.role_label})` : ''}
              </option>
            ))}
          </select>
        )}
        {!canReassign && (
          <button
            type="button"
            onClick={() => setRequestingAccess(true)}
            className="ml-auto flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
            title="Ask a loan's team to let you see a loan you're not on"
          >
            <KeyRound className="h-4 w-4" />
            Request access
          </button>
        )}
      </div>

      {error && <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      {loading && loans.length === 0 ? (
        <p className="mt-4 text-sm text-slate-500">Loading loans…</p>
      ) : loans.length === 0 ? (
        <p className="mt-4 text-sm text-slate-500">
          {search || status || officer || dealStatus !== DEFAULT_DEAL_STATUS
            ? 'No loans match these filters.'
            : 'No active loans. Convert an opportunity from the Pipeline to create one, or choose "All deals" to include lost and abandoned ones.'}
        </p>
      ) : (
        <div className={`-mx-5 mt-4 overflow-x-auto sm:-mx-6 ${loading ? 'opacity-60' : ''}`}>
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium uppercase tracking-wide text-slate-400">
                <th className="px-5 py-2.5 font-medium sm:px-6">Loan</th>
                <th className="px-3 py-2.5 font-medium">Borrower</th>
                <th className="px-3 py-2.5 font-medium">Team</th>
                <th className="px-3 py-2.5 text-right font-medium">Amount</th>
                <th className="px-3 py-2.5 font-medium">Status</th>
                <th className="px-3 py-2.5 font-medium">Expected Close</th>
                <th className="px-3 py-2.5 font-medium">Created</th>
                <th className="px-5 py-2.5 sm:px-6">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loans.map((loan) => (
                <tr key={loan.id} onClick={() => openLoan(loan)} className="cursor-pointer align-top hover:bg-slate-50">
                  <td className="px-5 py-3 sm:px-6">
                    {/* A real button so the row can be opened from the keyboard */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        openLoan(loan)
                      }}
                      className="text-left font-semibold text-slate-900 hover:text-emerald-700 focus:outline-none focus-visible:underline"
                    >
                      {loan.name || loanNumber(loan)}
                    </button>
                    <p className="text-xs text-slate-400">
                      <span className="tabular-nums">{loanNumber(loan)}</span>
                      {loan.stage_name ? ` · ${loan.stage_name}` : ''}
                    </p>
                  </td>
                  <td className="px-3 py-3">
                    <p className="text-slate-900">{personName(loan.borrower) || '—'}</p>
                    {loan.borrower?.full_name?.trim() && <p className="text-xs text-slate-400">{loan.borrower.email}</p>}
                    <NotInvitedBadge borrower={loan.borrower} />
                  </td>
                  <td className="px-3 py-3 text-slate-600">
                    {officersOf(loan).length
                      ? officersOf(loan).map((o, i) => (
                          <span key={o.id} className={o.is_ghl_assignee ? 'font-medium text-slate-900' : undefined}>
                            {i > 0 && ', '}
                            {personName(o)}
                            {o.is_ghl_assignee && <GhlBadge />}
                          </span>
                        ))
                      : 'Unassigned'}
                  </td>
                  <td className="px-3 py-3 text-right font-semibold text-slate-900">{formatAmount(loan.loan_amount) || '—'}</td>
                  <td className="px-3 py-3">
                    <StatusBadge loan={loan} />
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-slate-600">{formatDate(loan.expected_close_date) || '—'}</td>
                  <td className="whitespace-nowrap px-3 py-3 text-slate-600">
                    {formatDate(loan.opportunity_created_at || loan.created_at) || '—'}
                  </td>
                  <td className="px-5 py-2 text-right sm:px-6">
                    {loan.read_only ? (
                      <span className="inline-flex h-8 w-8 items-center justify-center text-slate-300" title="Read-only access">
                        <Eye className="h-4 w-4" />
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          openLoan(loan, 'edit')
                        }}
                        aria-label={`Edit ${loan.name || loanNumber(loan)}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {count > 0 && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 text-sm text-slate-500">
          <span>
            {count} loan{count === 1 ? '' : 's'} &middot; Page {page} of {pageCount}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPage((p) => p - 1)}
              disabled={page <= 1 || loading}
              className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
            >
              Previous
            </button>
            <button
              type="button"
              onClick={() => setPage((p) => p + 1)}
              disabled={page >= pageCount || loading}
              className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {editingId != null && (
        <LoanModal
          loanId={editingId}
          onClose={() => setEditingId(null)}
          onSaved={(saved) => setLoans((list) => list.map((l) => (l.id === saved.id ? saved : l)))}
        />
      )}

      {requestingAccess && <RequestAccessModal onClose={() => setRequestingAccess(false)} />}
    </div>
  )
}
