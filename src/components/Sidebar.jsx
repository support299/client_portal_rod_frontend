import { Plus, X } from 'lucide-react'
import { navSections } from '../common/constants/nav'
import logo from '../assets/flip-funding-logo.png'
import CountBadge from './admin/CountBadge'

function SidebarContent({ activeSection, onSelect, showMyLoans, unreadMessages }) {
  // With a single loan, My Loans would only repeat the dashboard
  const sections = navSections.filter((s) => s.id !== 'my-loans' || showMyLoans || activeSection === 'my-loans')

  return (
    <div className="flex h-full flex-col bg-white">
      <div className="px-6 py-6">
        <img src={logo} alt="Flip Funding" className="h-12 w-auto" />
      </div>

      <nav className="flex-1 overflow-y-auto px-3 pb-4">
        <ul className="space-y-1">
          {sections.map(({ id, label, icon: Icon }) => {
            const active = id === activeSection
            return (
              <li key={id}>
                <button
                  type="button"
                  onClick={() => onSelect(id)}
                  className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    active
                      ? 'border-l-4 border-emerald-600 bg-emerald-50 text-emerald-700'
                      : 'border-l-4 border-transparent text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-[18px] w-[18px] shrink-0" />
                  <span className="truncate">{label}</span>
                  {id === 'messages' && <CountBadge count={unreadMessages} label="unread" className="ml-auto" />}
                </button>
              </li>
            )
          })}
        </ul>
      </nav>

      <div className="p-4">
        <button
          type="button"
          onClick={() => onSelect('draw-requests')}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-800"
        >
          <Plus className="h-4 w-4" />
          New Draw Request
        </button>
      </div>
    </div>
  )
}

export default function Sidebar({ activeSection, onSelect, isOpen, onClose, showMyLoans, unreadMessages }) {
  const handleSelect = (id) => {
    onSelect(id)
    onClose()
  }
  const content = (
    <SidebarContent
      activeSection={activeSection}
      onSelect={handleSelect}
      showMyLoans={showMyLoans}
      unreadMessages={unreadMessages}
    />
  )

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 lg:block">
        <div className="sticky top-0 h-screen">{content}</div>
      </aside>

      {/* Mobile / tablet off-canvas sidebar */}
      <div
        className={`fixed inset-0 z-50 lg:hidden ${isOpen ? '' : 'pointer-events-none'}`}
        aria-hidden={!isOpen}
      >
        <div
          className={`absolute inset-0 bg-slate-900/40 transition-opacity duration-200 ${
            isOpen ? 'opacity-100' : 'opacity-0'
          }`}
          onClick={onClose}
        />
        <div
          className={`absolute inset-y-0 left-0 w-72 max-w-[80%] transform bg-white shadow-xl transition-transform duration-200 ${
            isOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="absolute right-3 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
          {content}
        </div>
      </div>
    </>
  )
}
