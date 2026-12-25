import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { AlertTriangle, ArrowLeft, ClipboardList, Eye, MessageSquare } from 'lucide-react'
import { fetchLoanPage } from '../../api/admin'
import { fetchLoanChat } from '../../api/chats'
import { fetchExceptions } from '../../api/exceptions'
import { useAuth } from '../../common/auth/AuthContext'
import { money } from '../../utils/draws'
import { errorMessage } from '../../utils/errors'
import { formatDate } from '../../utils/format'
import LoanDocuments from './LoanDocuments'
import LoanDraws, { staffActionStatuses } from './LoanDraws'
import { LoanExceptionsModal } from './LoanExceptions'
import { BorrowerCard, CopyButton, LoanDetails } from './LoanInfo'
import LoanNotes from './LoanNotes'
import { EditLoanForm, SavedNotice, StatusBadge, confirmDiscard, loanFormKey, useSavedNotice } from './LoansSection'
import RequestAccessCard from './RequestAccessCard'
import { TaskModal } from './TasksSection'

// In-page sections, in order; /admin/loans/12#draws scrolls to one. count: which number its pill shows.
// #overview scrolls to the header. #exceptions isn't a section: it opens the Exceptions modal
// (the Exceptions tab links there).
const sections = [
  { id: 'loan', label: 'Loan' },
  { id: 'draws', label: 'Draws', count: 'draws' },
  { id: 'documents', label: 'Documents', count: 'documents' },
  { id: 'details', label: 'GHL details' },
  { id: 'contacts', label: 'Borrower' },
  { id: 'notes', label: 'Notes' },
]

const card = 'rounded-xl border border-slate-200 bg-white p-5 sm:p-6'
const headerButton =
  'flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-semibold text-slate-600 hover:bg-slate-100'

// "3 documents", "1 draw"
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`

// Whole days since the loan moved into its stage, as "Today", "1 day" or "12 days"
function daysInStage(since) {
  if (!since) return '—'
  const days = Math.floor((Date.now() - new Date(since).getTime()) / 86400000)
  if (days < 1) return 'Today'
  return plural(days, 'day')
}

function Section({ id, title, action, children }) {
  return (
    <section id={id} className={`${card} scroll-mt-20`}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-slate-900">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

// The page's outline while the loan loads
function PageSkeleton() {
  const bar = 'animate-pulse rounded bg-slate-100'
  return (
    <div aria-hidden="true" className="space-y-6">
      <div className={`${bar} h-5 w-32`} />
      <div className={`${card} space-y-5`}>
        <div className={`${bar} h-6 w-1/3`} />
        <div className="flex gap-2">
          <div className={`${bar} h-5 w-24 rounded-full`} />
          <div className={`${bar} h-5 w-28`} />
        </div>
        <div className="grid grid-cols-2 gap-4 border-t border-slate-100 pt-5 sm:grid-cols-5">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="space-y-2">
              <div className={`${bar} h-3 w-16`} />
              <div className={`${bar} h-4 w-20`} />
            </div>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className={`${card} space-y-4 lg:col-span-2`}>
          <div className={`${bar} h-5 w-32`} />
          <div className={`${bar} h-9 w-full`} />
          <div className="grid grid-cols-2 gap-4">
            <div className={`${bar} h-9`} />
            <div className={`${bar} h-9`} />
          </div>
        </div>
        <div className={`${card} space-y-3`}>
          <div className={`${bar} h-5 w-24`} />
          <div className={`${bar} h-12 w-full`} />
        </div>
      </div>
    </div>
  )
}

/** Everything about one loan for staff: details, draws, documents and the people on it. */
export default function LoanPage() {
  const { loanId } = useParams()
  const { hash } = useLocation()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [loan, setLoan] = useState(null)
  // The rest of the single page call; each section takes its part and refreshes itself after that
  const [page, setPage] = useState(null)
  const [error, setError] = useState('')
  // The 403 body when the loan exists but the viewer isn't on it: {loan, pending_request}
  const [accessDenied, setAccessDenied] = useState(null)
  // The loan form has changes that aren't saved yet
  const [dirty, setDirty] = useState(false)
  const [saved, showSaved] = useSavedNotice()
  const [chatError, setChatError] = useState('')
  const [creatingTask, setCreatingTask] = useState(false)
  const [showingExceptions, setShowingExceptions] = useState(false)
  // Read-only grantees asking for full access from the page
  const [upgrading, setUpgrading] = useState(false)
  // What waits on someone: document requests not complete, draws waiting on staff, unresolved exceptions.
  // The documents and draws sections keep the first two up to date as staff work through them.
  const [counts, setCounts] = useState({ documents: 0, draws: 0, exceptions: 0 })
  // The section in view, for the sticky section links
  const [activeId, setActiveId] = useState(null)

  useEffect(() => {
    let cancelled = false
    setLoan(null)
    setPage(null)
    setError('')
    setAccessDenied(null)
    setUpgrading(false)
    setCounts({ documents: 0, draws: 0, exceptions: 0 })
    fetchLoanPage(loanId)
      .then((data) => {
        if (cancelled) return
        setLoan(data.loan)
        setPage({
          stages: Array.isArray(data.stages) ? data.stages : [],
          draws: { draws: data.draws, summary: data.draw_summary },
          documents: { requests: data.document_requests, documents: data.documents, types: data.document_types },
          notes: data.notes,
        })
        setCounts((c) => ({
          ...c,
          documents: (data.document_requests ?? []).filter((r) => r.status !== 'uploaded').length,
          draws: (data.draws ?? []).filter((d) => staffActionStatuses.includes(d.status)).length,
        }))
      })
      .catch((err) => {
        if (cancelled) return
        if (err.status === 403 && err.data?.code === 'loan_access_required') setAccessDenied(err.data)
        else setError(errorMessage(err))
      })
    return () => {
      cancelled = true
    }
  }, [loanId])

  const loadExceptionCount = useCallback(async () => {
    try {
      const list = await fetchExceptions(loanId)
      setCounts((c) => ({ ...c, exceptions: (list ?? []).filter((e) => e.status !== 'resolved').length }))
    } catch {
      // The count is a hint; the Exceptions modal shows any error
    }
  }, [loanId])

  useEffect(() => {
    if (loan?.id) loadExceptionCount()
  }, [loan?.id, loadExceptionCount])

  const setDocumentCount = useCallback((n) => setCounts((c) => ({ ...c, documents: n })), [])
  const setDrawCount = useCallback((n) => setCounts((c) => ({ ...c, draws: n })), [])

  // Scroll to #section once the page has content to scroll to; #exceptions opens the Exceptions modal
  useEffect(() => {
    if (!loan || !hash) return
    if (hash === '#exceptions') {
      setShowingExceptions(true)
      return
    }
    document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [loan, hash])

  // The section links follow the section in the middle of the screen
  useEffect(() => {
    if (!loan) return
    const elements = sections.map((s) => document.getElementById(s.id)).filter(Boolean)
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting)
        if (visible.length) setActiveId(visible[0].target.id)
      },
      { rootMargin: '-35% 0px -60% 0px' },
    )
    elements.forEach((el) => observer.observe(el))
    return () => observer.disconnect()
  }, [loan])

  function closeExceptions() {
    setShowingExceptions(false)
    loadExceptionCount()
    // Drop the hash so a refresh doesn't reopen it and the tab's link opens it again
    if (hash === '#exceptions') navigate({ hash: '' }, { replace: true })
  }

  function goToSection(id) {
    navigate({ hash: id }, { replace: true })
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  // Leaving the page from inside the app with unsaved form changes asks first
  const mayLeave = () => !dirty || confirmDiscard()

  // Reloading or leaving the site with unsaved form changes asks first
  useEffect(() => {
    if (!dirty) return
    const onBeforeUnload = (e) => e.preventDefault()
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [dirty])

  async function openChat() {
    if (!mayLeave()) return
    setChatError('')
    try {
      const chat = await fetchLoanChat(loan.id)
      navigate(`/admin/notes?chat=${chat.id}`)
    } catch (err) {
      setChatError(errorMessage(err))
    }
  }

  const backLink = (
    <Link
      to="/admin/loans"
      onClick={(e) => {
        if (!mayLeave()) e.preventDefault()
      }}
      className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-slate-700"
    >
      <ArrowLeft className="h-4 w-4" />
      Back to Loans
    </Link>
  )

  if (!loan && accessDenied) {
    return (
      <div className="space-y-6">
        {backLink}
        <RequestAccessCard
          loan={accessDenied.loan}
          pendingRequest={accessDenied.pending_request}
          onChanged={(pending) => setAccessDenied((d) => ({ ...d, pending_request: pending }))}
        />
      </div>
    )
  }

  if (!loan) {
    if (!error) return <PageSkeleton />
    return (
      <div className={`${card} text-center text-sm`}>
        <p className="text-red-600">{error}</p>
        <Link to="/admin/loans" className="mt-3 inline-block font-semibold text-emerald-700 hover:text-emerald-800">
          Back to Loans
        </Link>
      </div>
    )
  }

  const readOnly = Boolean(loan.read_only)
  const loanLabel = loan.loan_number || `Loan #${loan.id}`
  const facts = [
    ['Loan amount', money(loan.loan_amount)],
    ['Holdback', money(loan.holdback_amount)],
    ['Stage', loan.stage_name || '—'],
    ['Days in stage', daysInStage(loan.last_stage_change_at)],
    ['Expected close', formatDate(loan.expected_close_date) || '—'],
  ]

  // What needs attention, each jumping to where it's handled
  const attention = [
    counts.documents > 0 && {
      label: `${plural(counts.documents, 'document request')} outstanding`,
      onClick: () => goToSection('documents'),
    },
    counts.draws > 0 && { label: `${plural(counts.draws, 'draw')} to review`, onClick: () => goToSection('draws') },
    counts.exceptions > 0 && {
      label: `${plural(counts.exceptions, 'open exception')}`,
      onClick: () => setShowingExceptions(true),
    },
  ].filter(Boolean)

  const current = activeId || hash.slice(1)

  return (
    <div className="space-y-6">
      {backLink}

      <header id="overview" className={`${card} scroll-mt-20`}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-xl font-bold text-slate-900">{loan.name || loanLabel}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <StatusBadge loan={loan} />
              <span className="inline-flex items-center font-medium tabular-nums text-slate-600">
                {loanLabel}
                <CopyButton value={loanLabel} label="loan number" />
              </span>
              {loan.pipeline_name && <span>&middot; {loan.pipeline_name}</span>}
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-1">
            <button type="button" onClick={() => setShowingExceptions(true)} className={headerButton}>
              <AlertTriangle className="h-3.5 w-3.5" />
              Exceptions
              {counts.exceptions > 0 && (
                <span className="rounded-full bg-amber-100 px-1.5 text-xs font-semibold text-amber-800">
                  {counts.exceptions}
                </span>
              )}
            </button>
            {!readOnly && (
              <button type="button" onClick={() => setCreatingTask(true)} className={headerButton}>
                <ClipboardList className="h-3.5 w-3.5" />
                New task
              </button>
            )}
            <button type="button" onClick={openChat} className={headerButton}>
              <MessageSquare className="h-3.5 w-3.5" />
              Loan chat
            </button>
          </div>
        </div>
        {chatError && <p className="mt-3 text-sm text-red-600">{chatError}</p>}
        {saved && <SavedNotice className="mt-3" />}

        <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-slate-100 pt-5 sm:grid-cols-3 lg:grid-cols-5">
          {facts.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-xs text-slate-400">{label}</dt>
              <dd className="mt-0.5 truncate text-sm font-semibold tabular-nums text-slate-900">{value}</dd>
            </div>
          ))}
        </dl>

        {attention.length > 0 && (
          <div className="mt-5 flex flex-wrap items-center gap-x-1 gap-y-1 rounded-lg bg-amber-50 px-3 py-2 text-sm">
            <span className="mr-1 font-semibold text-amber-900">Needs attention:</span>
            {attention.map((item, i) => (
              <span key={item.label} className="inline-flex items-center">
                {i > 0 && <span className="mr-1 text-amber-400">&middot;</span>}
                <button type="button" onClick={item.onClick} className="font-medium text-amber-800 hover:underline">
                  {item.label}
                </button>
              </span>
            ))}
          </div>
        )}
      </header>

      {readOnly && (
        <div className="rounded-xl border border-slate-200 bg-slate-100 px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <p className="flex items-center gap-2 text-slate-700">
              <Eye className="h-4 w-4 text-slate-500" />
              You have read-only access to this loan.
            </p>
            {!upgrading && (
              <button
                type="button"
                onClick={() => setUpgrading(true)}
                className="font-semibold text-emerald-700 hover:underline"
              >
                Request full access
              </button>
            )}
          </div>
          {upgrading && (
            <div className="mt-3">
              <RequestAccessCard
                loan={{ id: loan.id, loan_number: loan.loan_number, name: loan.name }}
                upgrade
                onChanged={() => setUpgrading(false)}
                onCancel={() => setUpgrading(false)}
              />
            </div>
          )}
        </div>
      )}

      <nav
        aria-label="Loan sections"
        className="sticky top-0 z-20 -mx-1 flex gap-2 overflow-x-auto bg-slate-50/95 px-1 py-2 backdrop-blur"
      >
        {sections.map((s) => {
          const count = s.count ? counts[s.count] : 0
          const active = current === s.id
          return (
            <a
              key={s.id}
              href={`#${s.id}`}
              aria-current={active ? 'location' : undefined}
              onClick={(e) => {
                e.preventDefault()
                goToSection(s.id)
              }}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold ${
                active ? 'bg-emerald-100 text-emerald-800' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
              }`}
            >
              {s.label}
              {count > 0 && (
                <span className="rounded-full bg-amber-100 px-1.5 text-xs font-semibold text-amber-800">{count}</span>
              )}
            </a>
          )
        })}
      </nav>

      {/* Wide screens: the main column takes the extra width, the side column stays readable and in view */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="min-w-0 space-y-6 lg:col-span-2 xl:col-span-1">
          {/* The same always-open form as the loan modal's Details tab; it holds the loan team too */}
          <Section id="loan" title="Loan Details">
            <EditLoanForm
              key={loanFormKey(loan)}
              loan={loan}
              stages={page.stages}
              canReassign={user?.role === 'admin'}
              readOnly={readOnly}
              onDirtyChange={setDirty}
              onSaved={(updated) => {
                setLoan(updated)
                setDirty(false)
                showSaved()
              }}
            />
          </Section>

          <Section id="draws" title="Draw Requests">
            <LoanDraws loanId={loan.id} initial={page.draws} readOnly={readOnly} onActionCountChange={setDrawCount} />
          </Section>

          <Section id="documents" title="Documents">
            <LoanDocuments
              loanId={loan.id}
              initial={page.documents}
              readOnly={readOnly}
              onOpenCountChange={setDocumentCount}
            />
          </Section>

          <Section id="details" title="GHL Details">
            <LoanDetails loan={loan} />
          </Section>
        </div>

        <div className="min-w-0 space-y-6 lg:sticky lg:top-16 lg:max-h-[calc(100vh-5rem)] lg:self-start lg:overflow-y-auto">
          <Section id="contacts" title="Borrower">
            <BorrowerCard loan={loan} readOnly={readOnly} />
          </Section>

          <Section id="notes" title="Internal Notes">
            <LoanNotes loanId={loan.id} initialNotes={page.notes} readOnly={readOnly} />
          </Section>
        </div>
      </div>

      {creatingTask && (
        <TaskModal
          initialLoan={{ id: loan.id, name: loan.name || loanLabel }}
          onClose={() => setCreatingTask(false)}
          onSaved={() => setCreatingTask(false)}
        />
      )}

      {showingExceptions && (
        <LoanExceptionsModal loanId={loan.id} loanLabel={loanLabel} readOnly={readOnly} onClose={closeExceptions} />
      )}
    </div>
  )
}
