// What the loan page and the loan modal both show about a loan: its details synced from GHL and
// the people on it. Both read the loan from the loan page call (LoanDetailSerializer).
import { useEffect, useState } from 'react'
import { Check, Copy, Mail, Phone } from 'lucide-react'
import { inviteBorrower } from '../../api/admin'
import { errorMessage } from '../../utils/errors'
import { customFieldValue, formatDate } from '../../utils/format'
import { DetailGroup, DetailRow } from './DetailList'

export function personName(user) {
  return user?.full_name?.trim() || user?.email || null
}

// A loan can have several officers; older responses only carry the first as loan_officer
export function officersOf(loan) {
  return loan.loan_officers ?? (loan.loan_officer ? [loan.loan_officer] : [])
}

// Copies text to the clipboard; shows a check for a moment once copied
export function CopyButton({ value, label }) {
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

// Everything synced from GHL about the loan's contact and opportunity, for the full loan page
export function LoanDetails({ loan }) {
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

      <DetailGroup title="Record">
        <DetailRow label="Created">{formatDate(loan.created_at, true)}</DetailRow>
        <DetailRow label="Last updated">{formatDate(loan.updated_at, true)}</DetailRow>
        <DetailRow label="Last synced from GHL">{formatDate(loan.synced_at, true)}</DetailRow>
      </DetailGroup>
    </div>
  )
}

export function ContactCard({ person, label, badge, children }) {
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

const iconLink =
  'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700'

// One line per person: initial, name · role, the Main badge, and email / call as icons
function PersonRow({ person, role, main = false, children }) {
  const name = personName(person)
  return (
    <div className="py-2">
      <div className="flex items-center gap-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600">
          {name?.charAt(0)?.toUpperCase() ?? '·'}
        </span>
        <p className="min-w-0 flex-1 break-words text-sm">
          <span className="font-semibold text-slate-900">{name}</span>
          <span className="text-slate-500"> · {role}</span>
          {main && (
            <span className="ml-1.5 inline-flex items-center rounded-full bg-indigo-100 px-1.5 py-0.5 align-middle text-[10px] font-semibold text-indigo-700">
              Main · GHL
            </span>
          )}
        </p>
        {person.email && (
          <a href={`mailto:${person.email}`} aria-label={`Email ${name}`} title={person.email} className={iconLink}>
            <Mail className="h-4 w-4" />
          </a>
        )}
        {person.phone && (
          <a href={`tel:${person.phone.replace(/[^\d+]/g, '')}`} aria-label={`Call ${name}`} title={person.phone} className={iconLink}>
            <Phone className="h-4 w-4" />
          </a>
        )}
      </div>
      {children && <div className="pl-11">{children}</div>}
    </div>
  )
}

// The borrower in one line, with the invite prompt while they can't log in (the team is in the form)
export function BorrowerRow({ loan, readOnly = false }) {
  if (!loan.borrower) return <p className="py-2 text-sm text-slate-400">No borrower linked yet.</p>
  return (
    <PersonRow person={loan.borrower} role="Borrower">
      {loan.borrower.has_password === false && !readOnly && (
        <InviteBorrower loanId={loan.id} status={loan.borrower.password_status} />
      )}
    </PersonRow>
  )
}

// The borrower (with the invite prompt while they can't log in) and the loan team, for the full page
export function LoanPeople({ loan, readOnly = false }) {
  const officers = officersOf(loan)
  return (
    <div className="divide-y divide-slate-100">
      <ContactCard person={loan.borrower} label="Borrower">
        {loan.borrower?.has_password === false && !readOnly && (
          <InviteBorrower loanId={loan.id} status={loan.borrower.password_status} />
        )}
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
  )
}
