import { useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'

// Days from today to a YYYY-MM-DD date, or null when there's no date
function daysUntil(date) {
  if (!date) return null
  const target = new Date(`${date}T00:00:00`)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return Math.round((target - today) / 86_400_000)
}

function StageIcon({ state, number }) {
  if (state === 'complete') {
    return (
      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-700 text-white">
        <Check className="h-4 w-4" />
      </div>
    )
  }
  return (
    <div
      className={`flex h-8 w-8 items-center justify-center rounded-full border-2 bg-white text-xs font-semibold ${
        state === 'current' ? 'border-emerald-700 text-emerald-800' : 'border-slate-200 text-slate-500'
      }`}
    >
      {number}
    </div>
  )
}

function closingNote(days) {
  if (days == null || days < 0) return null
  if (days === 0) return 'today'
  return days === 1 ? 'tomorrow' : `in ${days} days`
}

// The top of the dashboard: which property this is, with the loan's number, amount and closing
// date. `funded` is undefined until the loan's details load; `children` go on the right.
export function LoanHeader({ loan, funded, children }) {
  const closingAhead = funded === false
  const note = closingAhead ? closingNote(daysUntil(loan.raw?.expected_close_date)) : null
  const facts = [
    loan.loanNumber && loan.loanNumber !== loan.loanName && `Loan ${loan.loanNumber}`,
    loan.loanAmount,
    loan.closingDate && `${closingAhead ? 'Target closing' : 'Closing date'} ${loan.closingDate}${note ? ` (${note})` : ''}`,
  ].filter(Boolean)

  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <h1 className="break-words text-2xl font-bold text-slate-900 sm:text-3xl">{loan.loanName}</h1>
        <p className="mt-2 text-sm tabular-nums text-slate-600">{facts.join(' · ')}</p>
      </div>
      {children}
    </header>
  )
}

// Where the loan is in the pipeline
export default function StatusTracker({ detail }) {
  const { stages, stageLabel, stageNote } = detail
  const [showAll, setShowAll] = useState(false)
  // From Funded on, the stage the loan is in is itself marked complete, so the loan's place is
  // the last stage that isn't upcoming
  const currentIndex = stages.findLastIndex((s) => s.state !== 'upcoming')
  const next = stages[currentIndex + 1]

  if (!stageLabel) return null

  return (
    <section>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-semibold text-slate-900">{stageLabel}</h2>
        {stages.length > 0 && (
          <p className="shrink-0 text-sm tabular-nums text-slate-500">
            Step {currentIndex + 1} of {stages.length}
          </p>
        )}
      </div>
      {stageNote && <p className="mt-1 text-sm text-slate-600">{stageNote}</p>}

      {stages.length > 0 && (
        <>
          {/* One segment per step; the step count above says the same to screen readers */}
          <div aria-hidden="true" className="mt-4 flex gap-1">
            {stages.map((stage, i) => (
              <div key={stage.key} className={`h-1.5 flex-1 ${i <= currentIndex ? 'bg-emerald-700' : 'bg-slate-200'}`} />
            ))}
          </div>

          <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <p className="text-sm text-slate-500">{next && `Next: ${next.label}`}</p>
            <button
              type="button"
              aria-expanded={showAll}
              onClick={() => setShowAll((v) => !v)}
              className="flex items-center gap-1 py-1 text-sm font-semibold text-emerald-700 hover:underline"
            >
              {showAll ? 'Hide steps' : 'View all steps'}
              <ChevronDown className={`h-4 w-4 ${showAll ? 'rotate-180' : ''}`} />
            </button>
          </div>

          {showAll && (
            <ol aria-label="Loan progress" className="mt-4">
              {stages.map((stage, i) => (
                <li key={stage.key} className="relative flex items-center gap-3 pb-4 last:pb-0">
                  {i < stages.length - 1 && (
                    <div
                      className={`absolute bottom-0 left-[15px] top-8 w-0.5 ${i < currentIndex ? 'bg-emerald-700' : 'bg-slate-200'}`}
                    />
                  )}
                  <div className="shrink-0">
                    <StageIcon state={stage.state} number={i + 1} />
                  </div>
                  <span
                    aria-current={i === currentIndex ? 'step' : undefined}
                    className={`text-sm ${
                      i === currentIndex ? 'font-semibold text-slate-900' : i < currentIndex ? 'text-slate-700' : 'text-slate-500'
                    }`}
                  >
                    {stage.label}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </section>
  )
}
