import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertTriangle, MessageSquare, Pencil, Search, UserPlus, X } from 'lucide-react'
import { confirmMakeBroker, createUser, fetchLoans, fetchUsers, makeBroker, updateUser } from '../../api/admin'
import { chatErrorText, fetchLoanChat, startDirectChat } from '../../api/chats'

const PAGE_SIZE = 25

// The ?role= value and the wording for each account type filter
const ACCOUNT_TYPES = {
  all: { label: 'All', role: 'borrower,broker', one: 'account', many: 'accounts' },
  broker: { label: 'Brokers', role: 'broker', one: 'broker', many: 'brokers' },
  borrower: { label: 'Borrowers', role: 'borrower', one: 'borrower', many: 'borrowers' },
}

const inputClass =
  'mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-400 focus:outline-none'

// DRF returns { field: [messages] }; show the first one with its field name
function errorMessage(err) {
  const data = err?.data
  if (data && typeof data === 'object' && !data.detail) {
    const [field, messages] = Object.entries(data)[0] ?? []
    const message = Array.isArray(messages) ? messages[0] : messages
    if (message) return field === 'non_field_errors' ? message : `${field.replace(/_/g, ' ')}: ${message}`
  }
  return err?.message || 'Request failed'
}

// Edits a borrower or broker account, or adds a broker when `borrower` has no id (borrowers
// are created from their loans). Role is only sent when adding.
function EditBorrowerModal({ borrower, brokers, onClose, onSaved }) {
  const isNew = borrower.id == null
  const isBroker = borrower.role === 'broker'
  const title = isNew ? 'Add Broker' : isBroker ? 'Edit Broker' : 'Edit Borrower'
  const [form, setForm] = useState({
    first_name: borrower.first_name ?? '',
    last_name: borrower.last_name ?? '',
    email: borrower.email ?? '',
    phone: borrower.phone ?? '',
    broker: borrower.broker != null ? String(borrower.broker) : '',
    is_active: borrower.is_active ?? true,
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const onKeyDown = (e) => e.key === 'Escape' && !saving && onClose()
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose, saving])

  function handleChange(e) {
    const { name, value, type, checked } = e.target
    setForm((f) => ({ ...f, [name]: type === 'checkbox' ? checked : value }))
  }

  async function promote() {
    const name = borrower.full_name?.trim() || borrower.email
    if (!confirmMakeBroker(name, borrower.broker_name?.trim())) return
    setSaving(true)
    setError('')
    try {
      const saved = await makeBroker(borrower.id)
      onSaved({ ...saved, loan_count: borrower.loan_count })
    } catch (err) {
      setError(errorMessage(err))
      setSaving(false)
    }
  }

  async function demote() {
    const name = borrower.full_name?.trim() || borrower.email
    setSaving(true)
    setError('')
    try {
      // Changing the role unassigns their clients (done by the API), so say who first
      const data = await fetchUsers({ broker: borrower.id, page_size: 5 })
      const clients = data?.results ?? []
      const count = data?.count ?? 0
      const names = clients.map((c) => c.full_name?.trim() || c.email).join(', ')
      const more = count > clients.length ? ` and ${count - clients.length} more` : ''
      const warning = count
        ? `They will lose access to the loans, documents and chats of their ${count === 1 ? 'client' : `${count} clients`} (${names}${more}), who will have no broker.`
        : 'They have no clients.'
      if (!window.confirm(`Make ${name} a borrower?\n\n${warning}\n\nThey keep their login and their own loans.`)) {
        setSaving(false)
        return
      }
      const saved = await updateUser(borrower.id, { role: 'borrower' })
      onSaved({ ...saved, loan_count: borrower.loan_count })
    } catch (err) {
      setError(errorMessage(err))
      setSaving(false)
    }
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (!form.email.trim()) return

    const payload = {
      first_name: form.first_name.trim(),
      last_name: form.last_name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      broker: form.broker ? Number(form.broker) : null,
      is_active: form.is_active,
    }

    setSaving(true)
    setError('')
    try {
      // The update response has no loan_count, so keep the one from the list
      const saved = isNew
        ? await createUser({ ...payload, role: 'broker' })
        : await updateUser(borrower.id, payload)
      onSaved({ ...saved, loan_count: borrower.loan_count })
    } catch (err) {
      setError(errorMessage(err))
      setSaving(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
      onClick={() => !saving && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="max-h-full w-full max-w-md overflow-y-auto rounded-xl bg-white p-5 shadow-xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-900">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close"
            className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="borrower-first" className="text-xs font-medium text-slate-500">First Name</label>
              <input
                id="borrower-first"
                name="first_name"
                type="text"
                value={form.first_name}
                onChange={handleChange}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="borrower-last" className="text-xs font-medium text-slate-500">Last Name</label>
              <input
                id="borrower-last"
                name="last_name"
                type="text"
                value={form.last_name}
                onChange={handleChange}
                className={inputClass}
              />
            </div>
          </div>
          <div>
            <label htmlFor="borrower-email" className="text-xs font-medium text-slate-500">Email</label>
            <input
              id="borrower-email"
              name="email"
              type="email"
              required
              value={form.email}
              onChange={handleChange}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="borrower-phone" className="text-xs font-medium text-slate-500">Phone</label>
            <input
              id="borrower-phone"
              name="phone"
              type="tel"
              value={form.phone}
              onChange={handleChange}
              className={inputClass}
            />
          </div>
          {!isBroker && (
            <div>
              <label htmlFor="borrower-broker" className="text-xs font-medium text-slate-500">Broker</label>
              <select
                id="borrower-broker"
                name="broker"
                value={form.broker}
                onChange={handleChange}
                className={`${inputClass} bg-white`}
              >
                <option value="">No broker</option>
                {/* Keep the current broker selectable even if deactivated (not in the active list) */}
                {borrower.broker != null && !brokers.some((b) => b.id === borrower.broker) && (
                  <option value={borrower.broker}>{borrower.broker_name || `Broker #${borrower.broker}`}</option>
                )}
                {brokers.map((b) => (
                  <option key={b.id} value={b.id}>{b.full_name?.trim() || b.email}</option>
                ))}
              </select>
              <p className="mt-1 text-xs text-slate-400">
                The broker sees and manages all of this borrower&apos;s loans.
              </p>
            </div>
          )}
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input
              name="is_active"
              type="checkbox"
              checked={form.is_active}
              onChange={handleChange}
              className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            Active
          </label>

          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            {!isBroker && (
              <button
                type="button"
                onClick={promote}
                disabled={saving}
                className="mr-auto rounded-lg border border-indigo-200 px-4 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-50 disabled:opacity-60"
              >
                Make broker
              </button>
            )}
            {isBroker && !isNew && (
              <button
                type="button"
                onClick={demote}
                disabled={saving}
                className="mr-auto rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                Make borrower
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="rounded-lg px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {saving ? 'Saving…' : isNew ? 'Add Broker' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// The loans in a borrower's name, or a broker's clients' loans; picking one opens its chat.
// A broker can also be messaged directly.
function UserLoansModal({ account, onClose }) {
  const isBroker = account.role === 'broker'
  const name = account.full_name?.trim() || account.email
  const navigate = useNavigate()
  const [loans, setLoans] = useState([])
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const [opening, setOpening] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const onKeyDown = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    fetchLoans({ [isBroker ? 'broker' : 'borrower']: account.id, page, page_size: 50 })
      .then((data) => {
        if (cancelled) return
        const results = data?.results ?? []
        setLoans((prev) => (page === 1 ? results : [...prev, ...results]))
        setHasMore(Boolean(data?.next))
      })
      .catch((err) => !cancelled && setError(errorMessage(err)))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [account.id, isBroker, page])

  async function open(getChat) {
    setOpening(true)
    setError('')
    try {
      const chat = await getChat()
      navigate(`/admin/notes?chat=${chat.id}`)
    } catch (err) {
      setError(chatErrorText(err, 'Could not open the chat'))
      setOpening(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Chat with ${name}`}
        className="flex max-h-full w-full max-w-md flex-col rounded-xl bg-white p-5 shadow-xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex min-w-0 items-center gap-2">
              <h2 className="truncate text-base font-semibold text-slate-900">{name}</h2>
              <span
                className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  isBroker ? 'bg-indigo-100 text-indigo-700' : 'bg-emerald-100 text-emerald-700'
                }`}
              >
                {isBroker ? 'Broker' : 'Client'}
              </span>
            </div>
            <p className="text-xs text-slate-400">
              {isBroker ? "Their own and their clients' loans" : 'Loans'} &middot; choose one to open its chat
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-slate-400 hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {isBroker && (
          <button
            type="button"
            disabled={opening}
            onClick={() => open(() => startDirectChat(account.id))}
            className="mt-4 flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            <MessageSquare className="h-4 w-4" />
            Personal message
          </button>
        )}

        {error && <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

        <ul className="mt-4 min-h-0 divide-y divide-slate-100 overflow-y-auto">
          {loans.map((loan) => (
            <li key={loan.id}>
              <button
                type="button"
                disabled={opening}
                onClick={() => open(() => fetchLoanChat(loan.id))}
                className="w-full cursor-pointer rounded-lg px-2 py-3 text-left hover:bg-slate-50 disabled:opacity-60"
              >
                <span className="block truncate text-sm font-semibold text-slate-900">
                  {loan.name || `Loan ${loan.id}`}
                </span>
                <span className="block truncate text-xs text-slate-400">
                  {[loan.loan_number, loan.stage_name].filter(Boolean).join(' · ')}
                </span>
                {/* A broker's list mixes several people, so say whose loan each one is */}
                {isBroker && loan.borrower && (
                  <span className="mt-1 flex min-w-0 items-center gap-1.5">
                    <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                      Client
                    </span>
                    <span className="truncate text-xs font-medium text-slate-600">
                      {loan.borrower.full_name?.trim() || loan.borrower.email}
                    </span>
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>

        {loading && <p className="mt-3 text-sm text-slate-500">Loading loans…</p>}
        {!loading && !error && loans.length === 0 && <p className="mt-3 text-sm text-slate-500">No loans to show.</p>}
        {hasMore && !loading && (
          <button
            type="button"
            onClick={() => setPage((p) => p + 1)}
            className="mt-3 shrink-0 cursor-pointer text-sm font-semibold text-emerald-700 hover:underline"
          >
            Load more
          </button>
        )}
      </div>
    </div>
  )
}

export default function BorrowersSection() {
  const [borrowers, setBorrowers] = useState([])
  const [count, setCount] = useState(0)
  const [page, setPage] = useState(1)
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState('')
  const [activeFilter, setActiveFilter] = useState('')
  const [accountType, setAccountType] = useState('all')
  const [brokerFilter, setBrokerFilter] = useState('')
  const [brokers, setBrokers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(null)
  // Bumped after adding a broker, to refetch the list and the broker dropdowns
  const [reload, setReload] = useState(0)

  const pageCount = Math.max(1, Math.ceil(count / PAGE_SIZE))
  const [chatWith, setChatWith] = useState(null)

  // Debounce the search box; a new search starts from the first page
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(query.trim())
      setPage(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [query])

  // Active brokers, for the filter and the edit modal's dropdown
  useEffect(() => {
    let cancelled = false
    fetchUsers({ role: 'broker', is_active: 'true', page_size: 100 })
      .then((data) => !cancelled && setBrokers(data?.results ?? []))
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [reload])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    const { role } = ACCOUNT_TYPES[accountType]
    fetchUsers({ role, search, is_active: activeFilter, broker: brokerFilter, page, page_size: PAGE_SIZE })
      .then((data) => {
        if (cancelled) return
        setBorrowers(data?.results ?? [])
        setCount(data?.count ?? 0)
      })
      .catch((err) => !cancelled && setError(errorMessage(err)))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [search, accountType, activeFilter, brokerFilter, page, reload])

  const { one, many } = ACCOUNT_TYPES[accountType]

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-slate-900">Borrower / Broker Accounts</h2>
        <button
          type="button"
          onClick={() => setEditing({ role: 'broker' })}
          className="flex items-center gap-2 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
        >
          <UserPlus className="h-4 w-4" />
          Add Broker
        </button>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, email or phone"
            className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm focus:border-emerald-400 focus:outline-none"
          />
        </div>
        <select
          value={accountType}
          onChange={(e) => {
            setAccountType(e.target.value)
            // "Clients of this broker" only applies to borrowers
            setBrokerFilter('')
            setPage(1)
          }}
          aria-label="Filter by account type"
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-emerald-400 focus:outline-none"
        >
          {Object.entries(ACCOUNT_TYPES).map(([value, { label }]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
        <select
          value={activeFilter}
          onChange={(e) => {
            setActiveFilter(e.target.value)
            setPage(1)
          }}
          aria-label="Filter by status"
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-emerald-400 focus:outline-none"
        >
          <option value="">All statuses</option>
          <option value="true">Active</option>
          <option value="false">Inactive</option>
        </select>
        {accountType !== 'broker' && brokers.length > 0 && (
          <select
            value={brokerFilter}
            onChange={(e) => {
              setBrokerFilter(e.target.value)
              setPage(1)
            }}
            aria-label="Filter by broker"
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-emerald-400 focus:outline-none"
          >
            <option value="">All brokers</option>
            {brokers.map((b) => (
              <option key={b.id} value={b.id}>{b.full_name?.trim() || b.email}</option>
            ))}
          </select>
        )}
      </div>

      {error && <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      {loading && borrowers.length === 0 ? (
        <p className="mt-4 text-sm text-slate-500">Loading {many}…</p>
      ) : borrowers.length === 0 ? (
        <p className="mt-4 text-sm text-slate-500">
          {search || activeFilter || brokerFilter ? `No ${many} match these filters.` : `No ${many} yet.`}
        </p>
      ) : (
        <ul className={`mt-4 divide-y divide-slate-100 ${loading ? 'opacity-60' : ''}`}>
          {borrowers.map((borrower) => (
            <li key={borrower.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5">
              <button
                type="button"
                onClick={() => setChatWith(borrower)}
                title="Open chat"
                className="group min-w-0 cursor-pointer text-left"
              >
                <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 group-hover:text-emerald-700">
                  {borrower.full_name?.trim() || borrower.email}
                  <MessageSquare className="h-3.5 w-3.5 shrink-0 text-slate-300 group-hover:text-emerald-600" />
                </span>
                <span className="block text-xs text-slate-400">
                  {borrower.email} &middot; {borrower.phone || 'No phone'}
                </span>
              </button>
              <div className="flex items-center gap-2">
                {borrower.password_status === 'not_invited' && borrower.is_active && (
                  <span
                    title="No password and no invitation has ever been sent. Open one of their loans to send it."
                    className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800"
                  >
                    <AlertTriangle className="h-3 w-3" />
                    Not invited
                  </span>
                )}
                {borrower.broker_name?.trim() && (
                  <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                    {borrower.broker_name}
                  </span>
                )}
                {/* A broker has no loans of their own, only their clients' */}
                {borrower.role === 'broker' ? (
                  <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                    Broker
                  </span>
                ) : borrower.loan_count > 0 ? (
                  <Link
                    to={`/admin/loans?search=${encodeURIComponent(borrower.email)}`}
                    className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600 hover:bg-emerald-50 hover:text-emerald-700"
                  >
                    {borrower.loan_count} loan{borrower.loan_count === 1 ? '' : 's'}
                  </Link>
                ) : (
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-400">No loans</span>
                )}
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    borrower.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {borrower.is_active ? 'Active' : 'Inactive'}
                </span>
                <button
                  type="button"
                  onClick={() => setEditing(borrower)}
                  aria-label={`Edit ${borrower.full_name?.trim() || borrower.email}`}
                  className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                >
                  <Pencil className="h-4 w-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {count > 0 && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 text-sm text-slate-500">
          <span>
            {count} {count === 1 ? one : many} &middot; Page {page} of {pageCount}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPage((p) => p - 1)}
              disabled={page <= 1 || loading}
              className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
            >
              Previous
            </button>
            <button
              type="button"
              onClick={() => setPage((p) => p + 1)}
              disabled={page >= pageCount || loading}
              className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {chatWith && <UserLoansModal account={chatWith} onClose={() => setChatWith(null)} />}

      {editing && (
        <EditBorrowerModal
          borrower={editing}
          brokers={brokers}
          onClose={() => setEditing(null)}
          onSaved={(saved) => {
            // A new broker or a changed role affects the filtered list, client chips and broker dropdowns
            if (editing.id == null || saved.role !== editing.role) setReload((n) => n + 1)
            else setBorrowers((list) => list.map((b) => (b.id === saved.id ? saved : b)))
            setEditing(null)
          }}
        />
      )}
    </div>
  )
}
