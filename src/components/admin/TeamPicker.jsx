import { useEffect, useId, useState } from 'react'
import { Check, Search, X } from 'lucide-react'
import { fetchUsers } from '../../api/admin'
import { personName } from './LoanInfo'

// How many staff the list shows before anything is typed; typing searches all of them on the server
const BROWSE_LIMIT = 100
const SEARCH_LIMIT = 25

const roleOf = (user) => user?.role_label || 'Team'

/**
 * Picks a loan's team: the members as chips (remove, make main), and one search box that adds
 * people. Typing searches every active staff member on the server; with nothing typed the list
 * shows staff grouped by role, to browse.
 *
 * selected: member ids (strings). main: the main member's id, the opportunity's assigned user in
 * GHL; they can't be removed, only replaced by making someone else main. people: id → user, for
 * the chips' names. onToggle(id) adds or removes a member, onMakeMain(id) makes one main, and
 * onSeen(users) is told about every user the search loads, so the parent can name them.
 * Put it in a <fieldset disabled> to show the team with every control greyed out.
 */
export default function TeamPicker({ selected, main, people, onToggle, onMakeMain, onSeen }) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [results, setResults] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [active, setActive] = useState(0)
  const listId = useId()
  const term = query.trim()

  useEffect(() => {
    if (!open) return
    let cancelled = false
    const timer = setTimeout(
      () => {
        setLoading(true)
        fetchUsers({ is_active: 'true', staff: 'true', search: term, page_size: term ? SEARCH_LIMIT : BROWSE_LIMIT })
          .then((data) => {
            if (cancelled) return
            const list = (data?.results ?? []).filter((u) => u.role !== 'borrower')
            setResults(list)
            setTotal(data?.count ?? list.length)
            setActive(0)
            setError('')
            onSeen(list)
          })
          .catch(() => !cancelled && setError('Could not load team members.'))
          .finally(() => !cancelled && setLoading(false))
      },
      term ? 250 : 0,
    )
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [term, open, onSeen])

  // Browsing: grouped by role, A–Z; searching: in the server's order
  const options = term
    ? results
    : [...results].sort((a, b) => roleOf(a).localeCompare(roleOf(b)) || (personName(a) ?? '').localeCompare(personName(b) ?? ''))

  const isSelected = (id) => id === main || selected.includes(id)

  function pick(user) {
    const id = String(user.id)
    if (id === main) return
    onToggle(id)
    // Ready for the next name
    setQuery('')
  }

  function onKeyDown(e) {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setOpen(true)
      setActive((i) => Math.min(i + 1, options.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((i) => Math.max(i - 1, 0))
    } else if (e.key === 'Enter') {
      // Never submits the form: Enter picks the highlighted person
      e.preventDefault()
      if (open && options[active]) pick(options[active])
    } else if (e.key === 'Escape' && open) {
      // preventDefault keeps the loan modal open
      e.preventDefault()
      setOpen(false)
    }
  }

  // Main first, then in the order they were added
  const members = [...new Set([main, ...selected].filter(Boolean))]

  return (
    <div className="space-y-3">
      {members.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {members.map((id) => {
            const person = people[id]
            const name = person ? personName(person) : `User #${id}`
            const isMain = id === main
            return (
              <li
                key={id}
                className={`flex items-center gap-2 rounded-lg border py-1 pl-2.5 pr-1 text-sm ${
                  isMain ? 'border-indigo-200 bg-indigo-50' : 'border-slate-200 bg-white'
                }`}
              >
                <span className="font-medium text-slate-900">{name}</span>
                {person?.role_label && <span className="text-xs text-slate-500">{person.role_label}</span>}
                {isMain ? (
                  <span className="mr-1.5 rounded-full bg-indigo-100 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700">Main · GHL</span>
                ) : (
                  <>
                    {person?.ghl_user_id ? (
                      <button
                        type="button"
                        onClick={() => onMakeMain(id)}
                        className="rounded-md px-1.5 py-0.5 text-[11px] font-semibold text-slate-500 hover:bg-indigo-50 hover:text-indigo-700 disabled:cursor-not-allowed disabled:text-slate-300 disabled:hover:bg-transparent"
                      >
                        Make main
                      </button>
                    ) : (
                      <span className="text-[11px] text-slate-400" title="Not linked to a GHL user, so they can't be main">
                        No GHL user
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => onToggle(id)}
                      aria-label={`Remove ${name}`}
                      className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:cursor-not-allowed disabled:text-slate-300 disabled:hover:bg-transparent"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </>
                )}
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="text-sm text-slate-500">No one on the team yet.</p>
      )}

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          role="combobox"
          aria-label="Add a team member"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && options[active] ? `${listId}-${options[active].id}` : undefined}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={onKeyDown}
          placeholder="Add a person: type a name, email or phone"
          className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm focus:border-emerald-400 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400"
        />

        {open && (
          <ul
            id={listId}
            role="listbox"
            aria-label="Staff"
            // Keeps focus in the box while clicking a row, so several can be added in a row
            onMouseDown={(e) => e.preventDefault()}
            className="absolute z-10 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg"
          >
            {error && <li className="px-3 py-2 text-sm text-red-600">{error}</li>}
            {!error && loading && options.length === 0 && <li className="px-3 py-2 text-sm text-slate-500">Loading…</li>}
            {!error && !loading && options.length === 0 && (
              <li className="px-3 py-2 text-sm text-slate-500">{term ? `No one matches “${term}”.` : 'No active staff.'}</li>
            )}
            {options.map((user, i) => {
              const id = String(user.id)
              const chosen = isSelected(id)
              const header = !term && (i === 0 || roleOf(options[i - 1]) !== roleOf(user))
              return (
                <li key={user.id} role="presentation">
                  {header && (
                    <p className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">{roleOf(user)}</p>
                  )}
                  <div
                    id={`${listId}-${user.id}`}
                    role="option"
                    aria-selected={chosen}
                    onClick={() => pick(user)}
                    onMouseEnter={() => setActive(i)}
                    className={`flex cursor-pointer items-center gap-2 px-3 py-2 text-sm ${i === active ? 'bg-slate-100' : ''} ${
                      id === main ? 'cursor-default' : ''
                    }`}
                  >
                    <span className="flex h-4 w-4 shrink-0 items-center justify-center">
                      {chosen && <Check className="h-4 w-4 text-emerald-600" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="font-medium text-slate-900">{personName(user)}</span>
                      {term && user.role_label && <span className="text-slate-500"> · {user.role_label}</span>}
                      {user.full_name?.trim() && <span className="block truncate text-xs text-slate-400">{user.email}</span>}
                    </span>
                    {id === main && <span className="text-[11px] font-semibold text-indigo-700">Main</span>}
                    {chosen && id !== main && <span className="text-[11px] text-slate-400">Click to remove</span>}
                  </div>
                </li>
              )
            })}
            {!term && total > options.length && (
              <li className="border-t border-slate-100 px-3 py-2 text-xs text-slate-500">
                Showing {options.length} of {total}. Type to search everyone.
              </li>
            )}
          </ul>
        )}
      </div>
    </div>
  )
}
