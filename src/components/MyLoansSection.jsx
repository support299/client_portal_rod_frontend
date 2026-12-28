import { ChevronRight } from 'lucide-react'
import { useLoansOverview } from '../hooks/useLoans'
import { shortMoney } from '../utils/draws'
import { currency } from '../utils/format'

// The page's subtitle, e.g. "3 loans · $1,237,500 total"
export function loansSummary(loans) {
  if (loans.length === 0) return null
  const total = loans.reduce((sum, loan) => sum + (Number(loan.raw?.loan_amount) || 0), 0)
  return [`${loans.length} loan${loans.length === 1 ? '' : 's'}`, total > 0 && `${currency.format(total)} total`]
    .filter(Boolean)
    .join(' · ')
}

// What the loan is waiting on the borrower for
function needsOf({ needed, drawsNeedingInfo }) {
  return [
    ...drawsNeedingInfo.map((d) => `Draw #${d.number} needs more information`),
    needed > 0 && `${needed} document${needed === 1 ? '' : 's'} needed`,
  ].filter(Boolean)
}

const groups = [
  { title: 'Needs you', match: (row) => row.needs.length > 0 },
  { title: 'In progress', match: (row) => row.needs.length === 0 && !row.funded },
  { title: 'Funded', match: (row) => row.needs.length === 0 && row.funded },
]

function LoanRow({ row, onSelect }) {
  const { loan, needs, step, stepCount, funded, rehabAvailable } = row
  const facts = [
    loan.loanAmount,
    loan.closingDate && `${funded ? 'Closing date' : 'Target closing'} ${loan.closingDate}`,
  ].filter(Boolean)

  return (
    <li>
      <button
        type="button"
        onClick={() => onSelect(loan)}
        className="flex w-full items-center gap-4 px-5 py-4 text-left hover:bg-slate-50 sm:px-6"
      >
        <span className="flex min-w-0 flex-1 flex-col gap-x-8 gap-y-2 sm:flex-row sm:justify-between">
          <span className="min-w-0">
            <span className="block break-words text-sm font-semibold text-slate-900">{loan.loanName}</span>
            <span className="mt-0.5 block text-sm tabular-nums text-slate-500">
              {[loan.status, step && `Step ${step} of ${stepCount}`].filter(Boolean).join(' · ')}
            </span>
          </span>
          <span className="text-sm tabular-nums sm:shrink-0 sm:text-right">
            <span className="block text-slate-700">{facts.join(' · ')}</span>
            {needs.map((need) => (
              <span key={need} className="mt-0.5 block font-medium text-amber-800">
                {need}
              </span>
            ))}
            {rehabAvailable != null && (
              <span className="mt-0.5 block text-slate-500">{shortMoney(rehabAvailable)} rehab funds available</span>
            )}
          </span>
        </span>
        <ChevronRight className="h-5 w-5 shrink-0 text-slate-400" />
      </button>
    </li>
  )
}

// Every loan side by side, the ones waiting on the borrower first. Choosing one opens its dashboard.
export default function MyLoansSection({ loans, loading, error, onSelectLoan }) {
  const { overview, failed, reload } = useLoansOverview(loans)

  if (error) return <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
  if (loading || (loans.length > 0 && !overview)) return <p className="text-sm text-slate-500">Loading your loans…</p>
  if (loans.length === 0) return <p className="text-sm text-slate-600">You don’t have any loans yet.</p>

  const rows = overview.map((row) => ({ ...row, needs: needsOf(row) }))

  return (
    <div className="space-y-8">
      {failed && (
        <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          Some details couldn’t be loaded, so a loan that needs you may not say so.{' '}
          <button type="button" onClick={reload} className="font-semibold underline">
            Try again
          </button>
        </p>
      )}
      {groups.map(({ title, match }) => {
        const matching = rows.filter(match)
        if (matching.length === 0) return null
        return (
          <section key={title}>
            <h2 className="text-base font-semibold text-slate-900">{title}</h2>
            <ul className="mt-3 divide-y divide-slate-100 overflow-hidden rounded-lg border border-slate-200 bg-white">
              {matching.map((row) => (
                <LoanRow key={row.loan.id} row={row} onSelect={onSelectLoan} />
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
