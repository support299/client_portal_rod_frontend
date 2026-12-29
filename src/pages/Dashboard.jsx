import { useCallback, useMemo, useState } from 'react'
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useAuth } from '../common/auth/AuthContext'
import { navSections } from '../common/constants/nav'
import { useLoanDetail, useMyLoans } from '../hooks/useLoans'
import { useUnreadMessages } from '../hooks/useUnreadMessages'
import Sidebar from '../components/Sidebar'
import Topbar from '../components/Topbar'
import MyLoansSection from '../components/MyLoansSection'
import StatusTracker, { LoanHeader } from '../components/StatusTracker'
import DocumentChecklist from '../components/DocumentChecklist'
import RehabFunds, { drawsNeedingInfo } from '../components/RehabFunds'
import AssignedOfficer from '../components/AssignedOfficer'
import RecentActivity from '../components/RecentActivity'
import SectionPage from '../components/SectionPage'

// Sections the URL may name: the sidebar's, plus ones reached from inside other sections
const knownSections = new Set([...navSections.map((s) => s.id), 'conditions', 'deal-timeline', 'my-team'])

export default function Dashboard() {
  const { user, isBroker } = useAuth()
  const { loans: allLoans, loading: loansLoading, error: loansError, reload: reloadLoans } = useMyLoans()

  const unreadMessages = useUnreadMessages()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  // The section and the selected loan live in the URL (/documents?loan=12), so back/forward,
  // refresh and shared links all work. For brokers the selected client is there too (?client=5).
  const { section } = useParams()
  const activeSection = section || 'dashboard'
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const loanParam = searchParams.get('loan')
  const clientParam = searchParams.get('client')

  // A broker's clients, from their visible loans (each carries its borrower)
  const clients = useMemo(() => {
    if (!isBroker) return []
    const byId = new Map()
    for (const loan of allLoans) {
      const client = loan.raw?.borrower
      if (client && !byId.has(client.id)) byId.set(client.id, client)
    }
    // The broker's own loans ("My loans") come first, then clients by name
    return [...byId.values()].sort(
      (a, b) =>
        (b.id === user?.id) - (a.id === user?.id) ||
        (a.full_name?.trim() || a.email).localeCompare(b.full_name?.trim() || b.email),
    )
  }, [isBroker, allLoans, user?.id])

  // The client being viewed: the loan in the URL decides (so notification links land right),
  // else the client in the URL, else the first one
  const loanInUrl = allLoans.find((l) => String(l.id) === loanParam)
  const selectedClient = isBroker
    ? (loanInUrl?.raw?.borrower && clients.find((c) => c.id === loanInUrl.raw.borrower.id)) ||
      clients.find((c) => String(c.id) === clientParam) ||
      clients[0] ||
      null
    : null
  const selectedClientId = selectedClient?.id
  const loans = useMemo(
    () => (isBroker ? allLoans.filter((l) => l.raw?.borrower?.id === selectedClientId) : allLoans),
    [isBroker, allLoans, selectedClientId],
  )

  // The loan in the URL, else the first one (also when the URL names a loan that isn't theirs)
  const selectedProperty = loans.find((l) => String(l.id) === loanParam) || loans[0] || null
  const selectedId = selectedProperty?.id

  const urlSearch = useCallback(
    (loanId, clientId = selectedClient?.id) => {
      const params = new URLSearchParams()
      if (isBroker && clientId != null) params.set('client', clientId)
      if (loanId != null) params.set('loan', loanId)
      return params.toString()
    },
    [isBroker, selectedClient?.id],
  )

  // Go to a section, keeping the selected loan (or switching to loanId). The dashboard shows
  // every loan unless given a loanId.
  const setActiveSection = useCallback(
    (id, loanId = id === 'dashboard' ? null : selectedId) => {
      navigate({
        pathname: id === 'dashboard' ? '/' : `/${id}`,
        search: urlSearch(loanId),
      })
    },
    [navigate, selectedId, urlSearch],
  )

  // Switching loans within a section replaces the history entry rather than adding one
  const setSelectedProperty = useCallback(
    (property) => {
      navigate({ search: urlSearch(property?.id) }, { replace: true })
    },
    [navigate, urlSearch],
  )

  // Switching clients starts from that client's first loan
  const setSelectedClient = useCallback(
    (clientId) => {
      navigate({ search: urlSearch(null, clientId) }, { replace: true })
    },
    [navigate, urlSearch],
  )

  // With several loans the dashboard lists them all, until the URL names one of them
  const showAllLoans =
    activeSection === 'dashboard' && loans.length > 1 && !loans.some((l) => String(l.id) === loanParam)

  const {
    detail,
    loading: detailLoading,
    error: detailError,
    reload: reloadDetail,
  } = useLoanDetail(showAllLoans ? null : selectedProperty)
  // Documents to send come first, unless a draw was sent back or there are none
  const rehabFirst = detail && (drawsNeedingInfo(detail).length > 0 || detail.needed.length === 0)

  const openLoanDashboard = (property) => setActiveSection('dashboard', property.id)

  const hasLoans = loans.length > 0

  if (section && !knownSections.has(section)) return <Navigate to="/" replace />

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar
        activeSection={activeSection}
        onSelect={setActiveSection}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        unreadMessages={unreadMessages}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          onMenuClick={() => setSidebarOpen(true)}
          onOpenProfile={() => setActiveSection('profile')}
          clients={isBroker ? clients : undefined}
          selectedClient={selectedClient}
          onSelectClient={setSelectedClient}
        />

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {activeSection === 'dashboard' ? (
            loansLoading ? (
              <div className="mx-auto max-w-6xl py-24 text-center text-sm text-slate-500">
                Loading your loans…
              </div>
            ) : loansError ? (
              <div className="mx-auto max-w-6xl">
                <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">We couldn’t load your loans</h1>
                <p className="mt-2 text-sm text-red-700">
                  {loansError}{' '}
                  <button type="button" onClick={reloadLoans} className="font-semibold underline">
                    Try again
                  </button>
                </p>
              </div>
            ) : showAllLoans ? (
              <div className="mx-auto max-w-6xl">
                <MyLoansSection
                  title={
                    isBroker && selectedClientId !== user?.id
                      ? `Loans for ${selectedClient.full_name?.trim() || selectedClient.email}`
                      : 'Your loans'
                  }
                  loans={loans}
                  onSelectLoan={openLoanDashboard}
                  onNavigate={setActiveSection}
                />
              </div>
            ) : hasLoans ? (
              <div className="mx-auto max-w-6xl">
                {loans.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setActiveSection('dashboard')}
                    className="mb-4 flex items-center gap-1.5 py-1 text-sm font-semibold text-emerald-700 hover:underline"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    All loans
                  </button>
                )}

                {detailError ? (
                  <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
                    {detailError}{' '}
                    <button type="button" onClick={reloadDetail} className="font-semibold underline">
                      Try again
                    </button>
                  </div>
                ) : detailLoading || !detail ? (
                  <p className="text-sm text-slate-500">Loading your loan…</p>
                ) : (
                  <>
                    <LoanHeader detail={detail} />

                    <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_260px] lg:gap-14">
                      <div className="min-w-0 space-y-8">
                        <StatusTracker key={selectedId} detail={detail} />
                        {(rehabFirst ? ['rehab', 'documents'] : ['documents', 'rehab']).map((part) =>
                          part === 'rehab' ? (
                            <RehabFunds key={part} detail={detail} onNavigate={setActiveSection} />
                          ) : (
                            <DocumentChecklist
                              key={part}
                              detail={detail}
                              userId={user?.id}
                              onChanged={reloadDetail}
                              onNavigate={setActiveSection}
                            />
                          ),
                        )}
                      </div>

                      <aside className="min-w-0 space-y-8">
                        <AssignedOfficer
                          officer={detail.assignedOfficer}
                          onMessage={() => setActiveSection('messages')}
                        />
                        <RecentActivity items={detail.recentActivity} />
                      </aside>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className="mx-auto max-w-6xl">
                <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
                  {isBroker ? 'No clients yet' : 'No loans yet'}
                </h1>
                <p className="mt-2 max-w-lg text-sm text-slate-600">
                  {isBroker
                    ? 'Your clients and their loans will show here once the team links borrowers to you.'
                    : 'Your loan will show here once our team sets it up. If you’ve already applied, make sure you’re signed in with the email you used on your application.'}
                </p>
              </div>
            )
          ) : (
            <SectionPage
              sectionId={activeSection}
              onChangeLoan={setSelectedProperty}
              onNavigate={setActiveSection}
              loans={loans}
              selectedLoan={selectedProperty}
              loanDetail={detail}
            />
          )}
        </main>
      </div>
    </div>
  )
}
