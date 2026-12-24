import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  AlertTriangle, ArrowLeft, Check, ClipboardList, Copy, Eye, Mail, MessageSquare, Pencil, Phone, X,
} from 'lucide-react'
import { fetchLoanPage, inviteBorrower } from '../../api/admin'
import { fetchLoanChat } from '../../api/chats'
import { useAuth } from '../../common/auth/AuthContext'
import { money } from '../../utils/draws'
import { errorMessage } from '../../utils/errors'
import { customFieldValue, formatDate } from '../../utils/format'
import { DetailGroup, DetailRow } from './DetailList'
import LoanDocuments from './LoanDocuments'
import LoanDraws from './LoanDraws'
import { LoanExceptionsModal } from './LoanExceptions'
import LoanNotes from './LoanNotes'
import { EditLoanForm, StatusBadge } from './LoansSection'
import RequestAccessCard from './RequestAccessCard'
import { TaskModal } from './TasksSection'

// In-page sections, in order; /admin/loans/12#draws scrolls to one.
// #exceptions isn't a section: it opens the Exceptions modal (the Exceptions tab links there).
const sections = [
  { id: 'overview', label: 'Overview' },
  { id: 'draws', label: 'Draws' },
  { id: 'documents', label: 'Documents' },
  { id: 'details', label: 'Details' },
  { id: 'contacts', label: 'Contacts' },
  { id: 'notes', label: 'Notes' },
]

const card = 'rounded-xl border border-slate-200 bg-white p-5 sm:p-6'

// Copies text to the clipboard; shows a check for a moment once copied
function CopyButton({ value, label }) {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 1500)
    return () => clearTimeout(timer)
  }, [copied])

  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
    } catch {
      // Clipboard blocked (e.g. insecure context); nothing to do
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={copied ? 'Copied' : `Copy ${label}`}
      title={copied ? 'Copied' : `Copy ${label}`}
      className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-slate-400 hover:bg-slate-100 hover:text-slate-600"
    >
      {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
    </button>
  )
}

function personName(user) {
  return user?.full_name?.trim() || user?.email || null
}

// GHL custom fields with a value, named by the API (label) or, failing that, by their id
function namedFields(fields) {
  return (Array.isArray(fields) ? fields : [])
    .map((field) => ({ id: field.id, label: field.label, value: customFieldValue(field) }))
    .filter((field) => field.value != null)
}

function CustomFieldRows({ fields }) {
  return fields.map((field) => (
    <DetailRow key={field.id} label={field.label || <span className="font-mono text-xs">{field.id}</span>}>
      {field.value}
    </DetailRow>
  ))
}

// Everything synced from GHL about the loan's contact and opportunity
function LoanDetails({ loan }) {
  const contact = loan.contact_details
  const address = contact && [contact.address1, contact.city, [contact.state, contact.postal_code].filter(Boolean).join(' '), contact.country]
    .filter(Boolean)
    .join(', ')
  const contactFields = namedFields(contact?.custom_fields)
  const opportunityFields = namedFields(loan.custom_fields)

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <DetailGroup title="Contact">
          {contact ? (
            <>
              <DetailRow label="Name">{contact.contact_name || [contact.first_name, contact.last_name].filter(Boolean).join(' ')}</DetailRow>
              <DetailRow label="Company">{contact.company_name}</DetailRow>
              <DetailRow label="Email">
                {contact.email && (
                  <span className="inline-flex items-center gap-1">
                    <a href={`mailto:${contact.email}`} className="text-emerald-700 hover:underline">{contact.email}</a>
                    <CopyButton value={contact.email} label="email" />
                  </span>
                )}
              </DetailRow>
              <DetailRow label="Phone">
                {contact.phone && (
                  <span className="inline-flex items-center gap-1">
                    <a href={`tel:${contact.phone.replace(/[^\d+]/g, '')}`} className="text-emerald-700 hover:underline">{contact.phone}</a>
                    <CopyButton value={contact.phone} label="phone" />
                  </span>
                )}
              </DetailRow>
              <DetailRow label="Website">{contact.website}</DetailRow>
              <DetailRow label="Address">{address}</DetailRow>
              <DetailRow label="Type"><span className="capitalize">{contact.type}</span></DetailRow>
              <DetailRow label="Source">{contact.source}</DetailRow>
              <DetailRow label="Timezone">{contact.timezone}</DetailRow>
              <DetailRow label="Do not disturb">{contact.dnd ? 'Yes' : 'No'}</DetailRow>
              <DetailRow label="Added in GHL">{formatDate(contact.date_added, true)}</DetailRow>
              {contact.tags?.length > 0 && (
                <div className="flex flex-wrap justify-end gap-1.5 py-2">
                  {contact.tags.map((tag) => (
                    <span key={tag} className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">{tag}</span>
                  ))}
                </div>
              )}
            </>
          ) : (
            <p className="py-2 text-sm text-slate-400">No GHL contact on this opportunity.</p>
          )}
        </DetailGroup>

        <DetailGroup title="Opportunity">
          <DetailRow label="Pipeline">{loan.pipeline_name}</DetailRow>
          <DetailRow label="Stage">{loan.stage_name}</DetailRow>
          <DetailRow label="Status">
            {loan.opportunity_status && <span className="capitalize">{loan.opportunity_status}</span>}
          </DetailRow>
          <DetailRow label="Source">{loan.source}</DetailRow>
          <DetailRow label="Expected close">{formatDate(loan.expected_close_date)}</DetailRow>
          <DetailRow label="Original close">{formatDate(loan.original_close_date)}</DetailRow>
          <DetailRow label="Lost reason ID">{loan.lost_reason_id}</DetailRow>
          <DetailRow label="Stage changed">{formatDate(loan.last_stage_change_at, true)}</DetailRow>
          <DetailRow label="Status changed">{formatDate(loan.last_status_change_at, true)}</DetailRow>
          <DetailRow label="Created in GHL">{formatDate(loan.opportunity_created_at, true)}</DetailRow>
          <DetailRow label="Updated in GHL">{formatDate(loan.opportunity_updated_at, true)}</DetailRow>
          <CustomFieldRows fields={opportunityFields} />
        </DetailGroup>
      </div>

      {contactFields.length > 0 && (
        <DetailGroup title="Application details">
          <div className="grid grid-cols-1 gap-x-6 md:grid-cols-2">
            <CustomFieldRows fields={contactFields} />
          </div>
        </DetailGroup>
      )}

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <DetailGroup title="IDs">
          <DetailRow label="Opportunity ID"><span className="font-mono text-xs">{loan.opportunity}</span></DetailRow>
          <DetailRow label="Contact ID"><span className="font-mono text-xs">{loan.contact}</span></DetailRow>
          <DetailRow label="Location ID"><span className="font-mono text-xs">{loan.location_id}</span></DetailRow>
        </DetailGroup>
        <DetailGroup title="Record">
          <DetailRow label="Created">{formatDate(loan.created_at, true)}</DetailRow>
          <DetailRow label="Last updated">{formatDate(loan.updated_at, true)}</DetailRow>
          <DetailRow label="Last synced from GHL">{formatDate(loan.synced_at, true)}</DetailRow>
        </DetailGroup>
      </div>
    </div>
  )
}

function ContactCard({ person, label, badge, children }) {
  if (!person) return null
  return (
    <div className="flex items-start gap-3 py-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-sm font-semibold text-slate-600">
        {personName(person)?.charAt(0)?.toUpperCase() ?? '·'}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-slate-900">
          {personName(person)}
          {badge && (
            <span className="ml-1.5 inline-flex items-center rounded-full bg-indigo-100 px-1.5 py-0.5 align-middle text-[10px] font-semibold text-indigo-700">
              {badge}
            </span>
          )}
        </p>
        <p className="text-xs text-slate-400">{label}</p>
        <div className="mt-1.5 space-y-1 text-sm">
          {person.email && (
            <div className="flex items-center gap-1">
              <a href={`mailto:${person.email}`} className="flex min-w-0 items-center gap-1.5 break-all text-emerald-700 hover:underline">
                <Mail className="h-3.5 w-3.5 shrink-0" />
                {person.email}
              </a>
              <CopyButton value={person.email} label="email" />
            </div>
          )}
          {person.phone && (
            <div className="flex items-center gap-1">
              <a
                href={`tel:${person.phone.replace(/[^\d+]/g, '')}`}
                className="flex items-center gap-1.5 text-emerald-700 hover:underline"
              >
                <Phone className="h-3.5 w-3.5 shrink-0" />
                {person.phone}
              </a>
              <CopyButton value={person.phone} label="phone" />
            </div>
          )}
        </div>
        {children}
      </div>
    </div>
  )
}

// Shown under a borrower who hasn't set a password yet: emails them the set-password link
function InviteBorrower({ loanId, status, onSent }) {
  const [sending, setSending] = useState(false)
  const [message, setMessage] = useState('')
  const [failed, setFailed] = useState(false)

  async function send() {
    setSending(true)
    setMessage('')
    setFailed(false)
    try {
      const data = await inviteBorrower(loanId)
      setMessage(data?.detail || 'Invitation sent.')
      onSent?.()
    } catch (err) {
      setFailed(true)
      setMessage(errorMessage(err))
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="mt-2.5 rounded-lg border border-amber-200 bg-amber-50 p-2.5">
      <p className="text-xs text-amber-800">
        This borrower hasn&apos;t set a password yet, so they can&apos;t log in.
        {status === 'not_invited' && ' No invitation has been sent yet.'}
        {status === 'invited' && ' An invitation was sent earlier.'}
      </p>
      <button
        type="button"
        onClick={send}
        disabled={sending}
        className="mt-1.5 inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
      >
        <Mail className="h-3.5 w-3.5" />
        {sending ? 'Sending…' : 'Send invitation email'}
      </button>
      {message && <p className={`mt-1.5 text-xs ${failed ? 'text-red-600' : 'text-emerald-700'}`}>{message}</p>}
    </div>
  )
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
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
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

  const officers = loan.loan_officers ?? (loan.loan_officer ? [loan.loan_officer] : [])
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
              <span className="font-medium tabular-nums text-slate-600">{loanLabel}</span>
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
            {!editing && !readOnly && (
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit
              </button>
            )}
          </div>
        </div>
        {chatError && <p className="mt-3 text-sm text-red-600">{chatError}</p>}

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

        {editing && (
          <div className="mt-5 border-t border-slate-100 pt-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">Edit loan</h2>
              <button
                type="button"
                onClick={() => !saving && setEditing(false)}
                aria-label="Close edit form"
                className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <EditLoanForm
              loan={loan}
              stages={page.stages}
              canReassign={user?.role === 'admin'}
              onCancel={() => setEditing(false)}
              onSavingChange={setSaving}
              onSaved={(saved) => {
                setLoan(saved)
                setEditing(false)
              }}
            />
          </div>
        )}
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
          <Section id="draws" title="Draw Requests">
            <LoanDraws loanId={loan.id} initial={page.draws} readOnly={readOnly} />
          </Section>

          <Section id="documents" title="Documents">
            <LoanDocuments loanId={loan.id} initial={page.documents} readOnly={readOnly} />
          </Section>

          <Section id="details" title="Loan & Contact Details">
            <LoanDetails loan={loan} />
          </Section>
        </div>

        <div className="min-w-0 space-y-6">
          <Section id="contacts" title="Contacts">
            <div className="divide-y divide-slate-100">
              <ContactCard person={loan.borrower} label="Borrower">
                {loan.borrower?.has_password === false && !readOnly && <InviteBorrower loanId={loan.id} status={loan.borrower.password_status} />}
              </ContactCard>
              {officers.map((officer) => (
                <ContactCard
                  key={officer.id}
                  person={officer}
                  label={officer.role_label || 'Loan team'}
                  badge={officer.is_ghl_assignee ? 'Main · GHL' : null}
                />
              ))}
              {officers.length === 0 && <p className="py-3 text-sm text-slate-400">No one on the loan team yet.</p>}
            </div>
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
