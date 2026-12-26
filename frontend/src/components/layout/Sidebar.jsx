import { NavLink } from 'react-router-dom'
import {
  Bell,
  Bot,
  CreditCard,
  History,
  LayoutDashboard,
  LogOut,
  Receipt,
  Settings,
  ShieldCheck,
  TrendingUp,
  X,
} from 'lucide-react'

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/cards', label: 'My Cards', icon: CreditCard },
  { to: '/payments', label: 'Payments', icon: Receipt },
  { to: '/payments/history', label: 'Payment History', icon: History },
  { to: '/reminders', label: 'Reminders', icon: Bell },
  { to: '/insights', label: 'Credit Insights', icon: TrendingUp },
  { to: '/ai-assistant', label: 'AI Assistant', icon: Bot },
  { to: '/settings', label: 'Settings', icon: Settings },
]

function Sidebar({ open, onClose, onLogout }) {
  return (
    <>
      {/* Mobile / tablet backdrop */}
      {open && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/55 backdrop-blur-[1px] lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex h-dvh w-[260px] flex-col overflow-x-hidden border-r border-slate-800/80 bg-slate-900 text-slate-100 transition-transform duration-200 ease-out lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
        aria-label="Sidebar Navigation"
      >
        {/* Brand header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-5">
          <div className="flex min-w-0 items-center gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-500 text-white shadow-sm">
              <ShieldCheck size={22} strokeWidth={2} />
            </div>
            <div className="min-w-0">
              <p className="truncate text-[18px] font-bold leading-snug tracking-tight text-white">
                CreditGuard
              </p>
              <p className="truncate text-[12.5px] font-medium leading-tight text-slate-400">
                Smart Payment Protection
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close sidebar"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white lg:hidden"
          >
            <X size={20} strokeWidth={2} />
          </button>
        </div>

        {/* Navigation links */}
        <nav className="flex-1 space-y-1.5 overflow-y-auto overflow-x-hidden px-3.5 py-5">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/payments'}
              onClick={onClose}
              className={({ isActive }) =>
                `group flex min-h-[48px] items-center gap-3.5 rounded-xl px-3.5 text-[16px] tracking-[0.01em] transition-colors duration-150 ${
                  isActive
                    ? 'bg-blue-600 font-semibold text-white shadow-sm'
                    : 'font-medium text-slate-200 hover:bg-slate-800/90 hover:text-white'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    size={20}
                    strokeWidth={1.9}
                    className={`shrink-0 transition-colors ${
                      isActive
                        ? 'text-white'
                        : 'text-slate-300 group-hover:text-white'
                    }`}
                  />
                  <span className="truncate">{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Logout */}
        <div className="border-t border-slate-800 px-3.5 py-4">
          <button
            type="button"
            onClick={onLogout}
            className="group flex min-h-[48px] w-full items-center gap-3.5 rounded-xl px-3.5 text-[16px] font-medium tracking-[0.01em] text-slate-200 transition-colors duration-150 hover:bg-rose-500/15 hover:text-rose-200"
          >
            <LogOut
              size={20}
              strokeWidth={1.9}
              className="shrink-0 text-slate-300 transition-colors group-hover:text-rose-300"
            />
            <span className="truncate">Logout</span>
          </button>
        </div>
      </aside>
    </>
  )
}

export default Sidebar
