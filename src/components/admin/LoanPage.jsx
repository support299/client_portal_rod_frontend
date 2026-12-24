import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { AlertTriangle, ArrowLeft, ClipboardList, Eye, MessageSquare } from 'lucide-react'
import { fetchLoanPage } from '../../api/admin'
import { fetchLoanChat } from '../../api/chats'
import { useAuth } from '../../common/auth/AuthContext'
import { money } from '../../utils/draws'
import { errorMessage } from '../../utils/errors'
import { formatDate } from '../../utils/format'
import LoanDocuments from './LoanDocuments'
import LoanDraws from './LoanDraws'
import { LoanExceptionsModal } from './LoanExceptions'
import { CopyButton, LoanDetails, LoanPeople } from './LoanInfo'
import LoanNotes from './LoanNotes'
import { EditLoanForm, SavedNotice, StatusBadge, loanFormKey, useSavedNotice } from './LoansSection'
import RequestAccessCard from './RequestAccessCard'
import { TaskModal } from './TasksSection'

// In-page sections, in order; /admin/loans/12#draws scrolls to one.
// #exceptions isn't a section: it opens the Exceptions modal (the Exceptions tab links there).
const sections = [
  { id: 'overview', label: 'Overview' },
  { id: 'loan', label: 'Loan details' },
  { id: 'draws', label: 'Draws' },
  { id: 'documents', label: 'Documents' },
  { id: 'details', label: 'Contact & GHL' },
  { id: 'contacts', label: 'Contacts' },
  { id: 'notes', label: 'Notes' },
]

const card = 'rounded-xl border border-slate-200 bg-white p-5 sm:p-6'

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
  // Read-only grantees asking for full access from the page header
  const [upgrading, setUpgrading] = useState(false)

  useEffect(() => {
    let cancelled = false
    setLoan(null)
    setPage(null)
    setError('')
    setAccessDenied(null)
    setUpgrading(false)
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

  // Scroll to #section once the page has content to scroll to; #exceptions opens the Exceptions modal
  useEffect(() => {
    if (!loan || !hash) return
    if (hash === '#exceptions') {
      setShowingExceptions(true)
      return
    }
    document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [loan, hash])

  function closeExceptions() {
    setShowingExceptions(false)
    // Drop the hash so a refresh doesn't reopen it and the tab's link opens it again
    if (hash === '#exceptions') navigate({ hash: '' }, { replace: true })
  }

  // Reloading or leaving the site with unsaved form changes asks first
  useEffect(() => {
    if (!dirty) return
    const onBeforeUnload = (e) => e.preventDefault()
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [dirty])

  async function openChat() {
    setChatError('')
    try {
      const chat = await fetchLoanChat(loan.id)
      navigate(`/admin/notes?chat=${chat.id}`)
    } catch (err) {
      setChatError(errorMessage(err))
    }
  }

  if (!loan && accessDenied) {
    return (
      <div className="space-y-6">
        <Link
          to="/admin/loans"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-slate-700"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Loans
        </Link>
        <RequestAccessCard
          loan={accessDenied.loan}
          pendingRequest={accessDenied.pending_request}
          onChanged={(pending) => setAccessDenied((d) => ({ ...d, pending_request: pending }))}
        />
      </div>
    )
  }

  if (!loan) {
    return (
      <div className={`${card} text-center text-sm`}>
        {error ? (
          <>
            <p className="text-red-600">{error}</p>
            <Link to="/admin/loans" className="mt-3 inline-block font-semibold text-emerald-700 hover:text-emerald-800">
              Back to Loans
            </Link>
          </>
        ) : (
          <p className="text-slate-500">Loading loan…</p>
        )}
      </div>
    )
  }

  const readOnly = Boolean(loan.read_only)
  const loanLabel = loan.loan_number || `Loan #${loan.id}`
  const facts = [
    ['Loan amount', money(loan.loan_amount)],
    ['Holdback', money(loan.holdback_amount)],
    ['Expected close', formatDate(loan.expected_close_date) || '—'],
    ['Created', formatDate(loan.created_at) || '—'],
  ]

  return (
    <div className="space-y-6">
      <Link
        to="/admin/loans"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-slate-700"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Loans
      </Link>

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
              {readOnly && (
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-600">
                  <Eye className="h-3 w-3" />
                  Read-only access
                  <button
                    type="button"
                    onClick={() => setUpgrading((v) => !v)}
                    className="ml-1 font-semibold text-emerald-700 hover:underline"
                  >
                    Request full access
                  </button>
                </span>
              )}
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowingExceptions(true)}
              className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              Exceptions
            </button>
            {!readOnly && (
              <button
                type="button"
                onClick={() => setCreatingTask(true)}
                className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
              >
                <ClipboardList className="h-3.5 w-3.5" />
                New task
              </button>
            )}
            <button
              type="button"
              onClick={openChat}
              className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              Loan chat
            </button>
          </div>
        </div>
        {chatError && <p className="mt-3 text-sm text-red-600">{chatError}</p>}
        {saved && <SavedNotice className="mt-3" />}

        {upgrading && (
          <div className="mt-5 border-t border-slate-100 pt-5">
            <RequestAccessCard
              loan={{ id: loan.id, loan_number: loan.loan_number, name: loan.name }}
              upgrade
              onChanged={() => setUpgrading(false)}
              onCancel={() => setUpgrading(false)}
            />
          </div>
        )}

        <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-slate-100 pt-5 sm:grid-cols-4">
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs text-slate-400">{label}</dt>
              <dd className="mt-0.5 text-sm font-semibold tabular-nums text-slate-900">{value}</dd>
            </div>
          ))}
        </dl>

      </header>

      <nav aria-label="Loan sections" className="-mx-1 flex gap-2 overflow-x-auto px-1">
        {sections.map((s) => (
          <a
            key={s.id}
            href={`#${s.id}`}
            onClick={(e) => {
              e.preventDefault()
              navigate({ hash: s.id }, { replace: true })
              document.getElementById(s.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
            }}
            className={`shrink-0 rounded-full px-3 py-1.5 text-sm font-semibold ${
              hash === `#${s.id}` ? 'bg-emerald-100 text-emerald-800' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
            }`}
          >
            {s.label}
          </a>
        ))}
      </nav>

      {/* Wide screens: the main column takes the extra width, the side column stays readable */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="min-w-0 space-y-6 lg:col-span-2 xl:col-span-1">
          {/* The same always-open form as the loan modal's Details tab */}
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
            <LoanDraws loanId={loan.id} initial={page.draws} readOnly={readOnly} />
          </Section>

          <Section id="documents" title="Documents">
            <LoanDocuments loanId={loan.id} initial={page.documents} readOnly={readOnly} />
          </Section>

          <Section id="details" title="Contact & GHL Details">
            <LoanDetails loan={loan} />
          </Section>
        </div>

        <div className="min-w-0 space-y-6">
          <Section id="contacts" title="Contacts">
            <LoanPeople loan={loan} readOnly={readOnly} />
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
