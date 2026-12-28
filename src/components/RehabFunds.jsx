import { money } from '../utils/draws'
import { currency } from '../utils/format'

// Whole amounts without cents: $900, but $900.50
const amount = (value) => (Number.isInteger(Number(value)) ? currency.format(Number(value)) : money(value))

export const drawsNeedingInfo = (detail) => detail.draws.filter((d) => d.status === 'needs_info')

// The loan's rehab holdback: what's left, what's used, and the draw the borrower can act on.
// Shown once the loan is funded, or whenever a draw was sent back to them.
export default function RehabFunds({ detail, onNavigate }) {
  const { funded, drawSummary, drawsOpen, canRequestDraw } = detail
  const needsInfo = drawsNeedingInfo(detail)
  const holdback = Number(drawSummary?.holdback ?? 0)
  const hasFunds = holdback > 0
  if (needsInfo.length === 0 && !(funded && hasFunds)) return null

  const paid = Number(drawSummary?.redeemed ?? 0)
  const inProgress = Number(drawSummary?.in_progress ?? 0)
  const used = [paid > 0 && `${amount(paid)} paid out`, inProgress > 0 && `${amount(inProgress)} in progress`].filter(Boolean)
  const width = (value) => ({ width: `${Math.min(100, (value / holdback) * 100)}%` })

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6">
      <h2 className="text-lg font-semibold text-slate-900">Rehab funds</h2>

      {needsInfo.map((draw) => (
        <div key={draw.id} className="mt-3 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-sm font-medium text-slate-900">Draw #{draw.number} needs more information</p>
            {draw.staff_note?.trim() && (
              <p className="mt-0.5 whitespace-pre-line break-words text-sm text-slate-600">{draw.staff_note.trim()}</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => onNavigate('draw-requests')}
            className="shrink-0 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            Update draw
          </button>
        </div>
      ))}

      {hasFunds && (
        <div className={needsInfo.length ? 'mt-5 border-t border-slate-100 pt-4' : 'mt-3'}>
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
            <p className="text-sm tabular-nums text-slate-600">
              <span className="text-base font-semibold text-slate-900">{amount(drawSummary.available)}</span> available of{' '}
              {amount(holdback)}
            </p>
            {canRequestDraw && needsInfo.length === 0 && (
              <button
                type="button"
                onClick={() => onNavigate('draw-requests')}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100"
              >
                Request a draw
              </button>
            )}
          </div>
          {/* The figures around the bar say the same to screen readers */}
          <div aria-hidden="true" className="mt-3 flex h-1.5 overflow-hidden bg-slate-200">
            <div className="bg-emerald-700" style={width(paid)} />
            <div className="bg-emerald-400" style={width(inProgress)} />
          </div>
          {used.length > 0 && <p className="mt-2 text-sm tabular-nums text-slate-500">{used.join(' · ')}</p>}
          {!drawsOpen && (
            <p className="mt-2 text-sm text-slate-500">You can request draws once your loan reaches Post Closing.</p>
          )}
        </div>
      )}
    </section>
  )
}
