import { Construction } from 'lucide-react'
import { useAuth } from '../common/auth/AuthContext'
import { getSection } from '../common/constants/nav'
import LoanSwitcher, { LoanPicker } from './LoanSwitcher'
import ProfileSection from './ProfileSection'
import DrawRequestsSection from './DrawRequestsSection'
import ConditionsSection from './ConditionsSection'
import DocumentCenterSection from './DocumentCenterSection'
import MarketToolsSection from './MarketToolsSection'
import TeamSection from './TeamSection'
import ResourceCenterSection from './ResourceCenterSection'
import ChatPanel from './chat/ChatPanel'

function SectionHeader({ label, subtitle }) {
  return (
    <div className="mb-6">
      <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">{label}</h1>
      {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
    </div>
  )
}

function DealTimelineSection({ dealTimeline = [] }) {
  const orderedTimeline = [...dealTimeline].reverse()

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
      <h2 className="text-base font-semibold text-slate-900">Recent Activity</h2>

      {orderedTimeline.length === 0 ? (
        <p className="mt-4 text-sm text-slate-500">No timeline events yet.</p>
      ) : (
        <ul className="mt-4 divide-y divide-slate-100">
          {orderedTimeline.map((event) => (
            <li key={event.id} className="py-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                {event.date}
              </p>
              <p className="mt-0.5 text-sm font-semibold text-slate-900">{event.title}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function ComingSoonSection({ label }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-20 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
        <Construction className="h-6 w-6" />
      </div>
      <p className="mt-4 text-base font-semibold text-slate-900">{label} coming soon</p>
      <p className="mt-1 text-sm text-slate-500">This section is under construction.</p>
    </div>
  )
}

const sectionSubtitles = {
  'deal-timeline': 'Borrowers love seeing progress.',
  'draw-requests': 'Huge time saver.',
  conditions: 'Every lender asks for conditions.',
  documents: 'Instead of emailing PDFs back and forth.',
  tools: 'Small widgets investors actually use.',
  'my-team': 'Instead of generic support.',
  resources: 'Guides, forms and helpful documents from our team.',
  messages: 'Chat with your loan team about each of your loans.',
}

// Sections that show one loan at a time, so they name it and offer the loan switcher
const oneLoanSections = ['documents', 'draw-requests']

export default function SectionPage({
  sectionId,
  onChangeLoan,
  onNavigate,
  loans = [],
  selectedLoan = null,
  loanDetail = null,
}) {
  const { user } = useAuth()
  const section = getSection(sectionId)
  const label = section?.label ?? 'Section'
  const subtitle = sectionSubtitles[sectionId]
  const docs = loanDetail?.documents || { documentsNeeded: [], documentsSent: [] }

  let content
  switch (sectionId) {
    case 'deal-timeline':
      content = <DealTimelineSection />
      break
    case 'documents':
      // Keyed by loan, so a slow response for the loan switched away from is dropped
      content = <DocumentCenterSection key={selectedLoan?.id} selectedLoan={selectedLoan} userId={user?.id} />
      break
    case 'messages':
      content = (
        <ChatPanel
          onOpenDocuments={(loanId) =>
            // Only switch to a loan the borrower has; otherwise keep the current one
            onNavigate?.('documents', loans.some((l) => l.id === loanId) ? loanId : undefined)
          }
        />
      )
      break
    case 'profile':
      content = <ProfileSection />
      break
    case 'draw-requests':
      content = <DrawRequestsSection key={selectedLoan?.id} selectedLoan={selectedLoan} />
      break
    case 'conditions':
      content = (
        <ConditionsSection
          conditionsList={(docs.documentsNeeded || []).map((d) => ({
            id: d.id,
            name: d.name,
            status:
              d.status === 'Uploaded'
                ? 'Complete'
                : d.status === 'Needs Revision' || d.status === 'Rejected'
                  ? 'Rejected'
                  : 'Pending',
          }))}
        />
      )
      break
    case 'tools':
      content = <MarketToolsSection />
      break
    case 'my-team':
      content = <TeamSection />
      break
    case 'resources':
      content = <ResourceCenterSection />
      break
    default:
      content = <ComingSoonSection label={label} />
  }

  const aboutOneLoan = oneLoanSections.includes(sectionId)
  if (aboutOneLoan && !selectedLoan && loans.length > 1) {
    content = (
      <LoanPicker
        loans={loans}
        showDocuments={sectionId === 'documents'}
        onChoose={(loan) => onNavigate(sectionId, loan.id)}
      />
    )
  }

  return (
    <div className="mx-auto max-w-6xl">
      <SectionHeader label={label} subtitle={subtitle} />
      {aboutOneLoan && selectedLoan && (
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <h2 className="break-words text-lg font-semibold text-slate-900">{selectedLoan.loanName}</h2>
            {selectedLoan.status && <p className="text-sm text-slate-500">{selectedLoan.status}</p>}
          </div>
          <LoanSwitcher
            loans={loans}
            selectedId={selectedLoan.id}
            onChange={onChangeLoan}
            onShowAll={() => onNavigate('dashboard')}
          />
        </div>
      )}
      {content}
    </div>
  )
}
