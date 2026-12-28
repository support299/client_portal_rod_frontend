import { useEffect, useRef, useState } from 'react'
import { ArrowLeftRight, Check, ChevronDown } from 'lucide-react'
import { useWaitingCounts } from '../hooks/useLoans'

// The dashboard's "Switch loan" button: opens the list of loans, each with its stage and how many
// documents it's waiting on. Not shown when there's only one loan.
export default function LoanSwitcher({ loans, selectedId, onChange, refreshKey }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const button = useRef(null)
  const waiting = useWaitingCounts(loans, refreshKey)

  useEffect(() => {
    if (!open) return
    const onPointerDown = (e) => {
      if (!ref.current?.contains(e.target)) setOpen(false)
    }
    const onKeyDown = (e) => {
      if (e.key !== 'Escape') return
      setOpen(false)
      button.current?.focus()
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  if (loans.length < 2) return null

  const others = loans.filter((l) => l.id !== selectedId && waiting[l.id] > 0).length

  function choose(loan) {
    setOpen(false)
    button.current?.focus()
    if (loan.id !== selectedId) onChange(loan)
  }

  return (
    <div ref={ref} className="relative w-full shrink-0 sm:w-auto">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-2 rounded-lg border border-emerald-700 bg-white px-4 py-2.5 text-sm font-semibold text-emerald-800 hover:bg-emerald-50"
      >
        <ArrowLeftRight className="h-4 w-4 shrink-0" />
        Switch loan
        <span className="font-normal text-slate-500">{loans.length} loans</span>
        <ChevronDown className={`ml-auto h-4 w-4 shrink-0 ${open ? 'rotate-180' : ''}`} />
      </button>
      {others > 0 && (
        <p className="mt-1.5 text-sm text-amber-800 sm:text-right">
          {others} other {others === 1 ? 'loan needs' : 'loans need'} documents
        </p>
      )}

      {open && (
        <ul
          aria-label="Your loans"
          className="absolute right-0 top-12 z-20 max-h-96 w-full overflow-y-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg sm:w-96"
        >
          {loans.map((loan) => {
            const active = loan.id === selectedId
            const count = waiting[loan.id]
            return (
              <li key={loan.id}>
                <button
                  type="button"
                  aria-current={active ? 'true' : undefined}
                  onClick={() => choose(loan)}
                  className={`flex w-full items-start gap-3 px-4 py-3 text-left ${active ? 'bg-emerald-50' : 'hover:bg-slate-50'}`}
                >
                  <Check className={`mt-0.5 h-4 w-4 shrink-0 text-emerald-700 ${active ? '' : 'invisible'}`} />
                  <span className="min-w-0 flex-1">
                    <span className="block break-words text-sm font-semibold text-slate-900">{loan.loanName}</span>
                    <span className="block text-sm text-slate-500">
                      {[loan.status, loan.loanAmount].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                  {count > 0 && (
                    <span className="shrink-0 text-sm font-medium text-amber-800">
                      {count} document{count === 1 ? '' : 's'} needed
                    </span>
                  )}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
