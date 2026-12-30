import { useEffect, useRef, useState } from 'react'
import { ArrowLeftRight, Check, ChevronDown, ChevronRight } from 'lucide-react'
import { useWaitingCounts } from '../hooks/useLoans'

// From this many loans on, the list gets a search box
const SEARCH_FROM = 8

const NO_LOANS = []

function matches(loan, query) {
  const q = query.trim().toLowerCase()
  return !q || [loan.loanName, loan.loanNumber].some((text) => (text || '').toLowerCase().includes(q))
}

// A loan's name, stage and amount, with how many documents it's waiting on
function LoanSummary({ loan, waiting }) {
  return (
    <>
      <span className="min-w-0 flex-1">
        <span className="block break-words text-sm font-semibold text-slate-900">{loan.loanName}</span>
        <span className="block text-sm tabular-nums text-slate-500">
          {[loan.status, loan.loanAmount].filter(Boolean).join(' · ')}
        </span>
      </span>
      {waiting > 0 && (
        <span className="shrink-0 text-sm font-medium tabular-nums text-amber-800">
          {waiting} document{waiting === 1 ? '' : 's'} needed
        </span>
      )}
    </>
  )
}

// The "Switch loan" button of every page about one loan: opens the list of loans, ending with
// "All loans" (the dashboard). Not shown when there's only one loan.
export default function LoanSwitcher({ loans, selectedId, onChange, onShowAll }) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  // Counted up on each opening, so the list shows fresh counts
  const [openings, setOpenings] = useState(0)
  const ref = useRef(null)
  const button = useRef(null)
  const waiting = useWaitingCounts(loans, openings)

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
  const shown = loans.filter((l) => matches(l, query))

  function toggle() {
    if (!open) {
      setQuery('')
      setOpenings((n) => n + 1)
    }
    setOpen(!open)
  }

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
        onClick={toggle}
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
        <div className="absolute right-0 top-12 z-20 w-full overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg sm:w-96">
          {loans.length >= SEARCH_FROM && (
            <div className="border-b border-slate-100 p-2">
              <input
                type="search"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search your loans"
                aria-label="Search your loans"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 focus:border-emerald-600 focus:outline-none"
              />
            </div>
          )}
          {shown.length === 0 && <p className="px-4 py-3 text-sm text-slate-500">No loans match your search.</p>}
          <ul aria-label="Your loans" className="max-h-80 overflow-y-auto">
            {shown.map((loan) => {
              const active = loan.id === selectedId
              return (
                <li key={loan.id}>
                  <button
                    type="button"
                    aria-current={active ? 'true' : undefined}
                    onClick={() => choose(loan)}
                    className={`flex w-full items-start gap-3 px-4 py-3 text-left ${active ? 'bg-emerald-50' : 'hover:bg-slate-50'}`}
                  >
                    <Check className={`mt-0.5 h-4 w-4 shrink-0 text-emerald-700 ${active ? '' : 'invisible'}`} />
                    <LoanSummary loan={loan} waiting={waiting[loan.id]} />
                  </button>
                </li>
              )
            })}
          </ul>
          <button
            type="button"
            onClick={() => {
              setOpen(false)
              onShowAll()
            }}
            className="w-full border-t border-slate-200 py-3 pl-11 pr-4 text-left text-sm font-semibold text-emerald-700 hover:bg-slate-50"
          >
            All loans
          </button>
        </div>
      )}
    </div>
  )
}

// Asked before a page about one loan when there are several and none is chosen yet, so nothing is
// uploaded or requested on the wrong one.
export function LoanPicker({ loans, showDocuments = false, onChoose }) {
  const waiting = useWaitingCounts(showDocuments ? loans : NO_LOANS)

  return (
    <section>
      <h2 className="text-lg font-semibold text-slate-900">Which loan?</h2>
      <ul className="mt-3 divide-y divide-slate-100 overflow-hidden rounded-lg border border-slate-200 bg-white">
        {loans.map((loan) => (
          <li key={loan.id}>
            <button
              type="button"
              onClick={() => onChoose(loan)}
              className="flex w-full items-center gap-4 px-5 py-4 text-left hover:bg-slate-50 sm:px-6"
            >
              <LoanSummary loan={loan} waiting={waiting[loan.id]} />
              <ChevronRight className="h-5 w-5 shrink-0 text-slate-400" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
