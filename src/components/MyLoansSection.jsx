import { useLoansOverview } from '../hooks/useLoans'
import { shortMoney } from '../utils/draws'
import { currency } from '../utils/format'

// How many of the documents a loan still needs are named on its card
const NAMED_DOCUMENTS = 3

// e.g. "3 loans · $1,237,500 total"
function loansSummary(loans) {
  const total = loans.reduce((sum, loan) => sum + (Number(loan.raw?.loan_amount) || 0), 0)
  return [`${loans.length} loan${loans.length === 1 ? '' : 's'}`, total > 0 && `${currency.format(total)} total`]
    .filter(Boolean)
    .join(' · ')
}

function documentNames(needed) {
  const names = needed.slice(0, NAMED_DOCUMENTS).map((r) => r.name)
  const more = needed.length - names.length
  return names.join(', ') + (more > 0 ? ` and ${more} more` : '')
}

const needsBorrower = (row) => row.needed.length > 0 || row.drawsNeedingInfo.length > 0

const groups = [
  { title: 'Needs you', match: needsBorrower },
  { title: 'In progress', match: (row) => !needsBorrower(row) && !row.funded },
  { title: 'Funded', match: (row) => !needsBorrower(row) && row.funded },
]

const buttonStyles = {
  primary: 'bg-emerald-700 text-white hover:bg-emerald-800',
  secondary: 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-100',
}

// One line of a card: what's going on, and the button that deals with it
function ActionRow({ title, note, action, variant = 'primary', loanName, onClick }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-slate-100 py-3">
      <div className="min-w-0 flex-1 basis-48 text-sm">
        <p className={`font-medium tabular-nums ${variant === 'primary' ? 'text-amber-800' : 'text-slate-700'}`}>{title}</p>
        {note && <p className="mt-0.5 whitespace-pre-line break-words text-slate-600">{note}</p>}
      </div>
      {action && (
        <button
          type="button"
          onClick={onClick}
          aria-label={`${action}: ${loanName}`}
          className={`shrink-0 rounded-lg px-4 py-2 text-sm font-semibold ${buttonStyles[variant]}`}
        >
          {action}
        </button>
      )}
    </div>
  )
}

function LoanCard({ row, onSelect, onNavigate }) {
  const { loan, needed, drawsNeedingInfo, step, stepCount, stageNote, funded, rehabAvailable, canRequestDraw } = row
  const officer = loan.loanOfficer?.full_name?.trim() || loan.loanOfficer?.email
  const facts = [
    loan.loanNumber && loan.loanNumber !== loan.loanName && `Loan ${loan.loanNumber}`,
    loan.loanAmount,
    loan.closingDate && `${funded ? 'Closing date' : 'Target closing'} ${loan.closingDate}`,
  ].filter(Boolean)

  return (
    <li className="rounded-lg border border-slate-200 bg-white px-5 pt-5 sm:px-6">
      <h3 className="break-words text-lg font-semibold text-slate-900">{loan.loanName}</h3>
      {facts.length > 0 && <p className="mt-0.5 text-sm tabular-nums text-slate-600">{facts.join(' · ')}</p>}

      <div className="py-4">
        <div className="flex items-baseline justify-between gap-3 text-sm">
          <p className="font-medium text-slate-900">{loan.status}</p>
          {step && (
            <p className="shrink-0 tabular-nums text-slate-500">
              Step {step} of {stepCount}
            </p>
          )}
        </div>
        {/* One segment per step; the step count above says the same to screen readers */}
        {step && (
          <div aria-hidden="true" className="mt-2 flex gap-1">
            {Array.from({ length: stepCount }, (_, i) => (
              <div key={i} className={`h-1.5 flex-1 ${i < step ? 'bg-emerald-700' : 'bg-slate-200'}`} />
            ))}
          </div>
        )}
        {stageNote && <p className="mt-2 text-sm text-slate-600">{stageNote}</p>}
      </div>

      {drawsNeedingInfo.map((draw) => (
        <ActionRow
          key={draw.id}
          title={`Draw #${draw.number} needs more information`}
          note={draw.staff_note?.trim()}
          action="Update draw"
          loanName={loan.loanName}
          onClick={() => onNavigate('draw-requests', loan.id)}
        />
      ))}
      {needed.length > 0 && (
        <ActionRow
          title={`${needed.length} document${needed.length === 1 ? '' : 's'} needed`}
          note={documentNames(needed)}
          action="Upload documents"
          loanName={loan.loanName}
          onClick={() => onNavigate('documents', loan.id)}
        />
      )}
      {rehabAvailable != null && (
        <ActionRow
          title={`${shortMoney(rehabAvailable)} rehab funds available`}
          action={canRequestDraw && drawsNeedingInfo.length === 0 ? 'Request a draw' : null}
          variant="secondary"
          loanName={loan.loanName}
          onClick={() => onNavigate('draw-requests', loan.id)}
        />
      )}

      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-t border-slate-100 py-3 text-sm">
        <p className="min-w-0 break-words text-slate-500">
          {officer ? `Loan officer: ${officer}` : 'Loan officer not assigned yet'}
        </p>
        <button
          type="button"
          onClick={() => onSelect(loan)}
          aria-label={`View details: ${loan.loanName}`}
          className="font-semibold text-emerald-700 hover:underline"
        >
          View details
        </button>
      </div>
    </li>
  )
}

// The dashboard of someone with several loans: every loan in one place, the ones waiting on the
// borrower first, each with its progress and what to do next.
export default function MyLoansSection({ title, loans, onSelectLoan, onNavigate }) {
  const { overview, failed, reload } = useLoansOverview(loans)

  return (
    <div>
      <h1 className="break-words text-2xl font-bold text-slate-900 sm:text-3xl">{title}</h1>
      <p className="mt-2 text-sm tabular-nums text-slate-600">{loansSummary(loans)}</p>

      {!overview ? (
        <p className="mt-8 text-sm text-slate-500">Loading your loans…</p>
      ) : (
        <div className="mt-8 space-y-8">
          {failed && (
            <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
              Some details couldn’t be loaded, so a loan that needs you may not say so.{' '}
              <button type="button" onClick={reload} className="font-semibold underline">
                Try again
              </button>
            </p>
          )}
          {groups.map((group) => {
            const matching = overview.filter(group.match)
            if (matching.length === 0) return null
            return (
              <section key={group.title}>
                <h2 className="text-base font-semibold text-slate-900">
                  {group.title} <span className="font-normal tabular-nums text-slate-500">({matching.length})</span>
                </h2>
                <ul className="mt-3 space-y-4">
                  {matching.map((row) => (
                    <LoanCard key={row.loan.id} row={row} onSelect={onSelectLoan} onNavigate={onNavigate} />
                  ))}
                </ul>
              </section>
            )
          })}
        </div>
      )}
    </div>
  )
}
