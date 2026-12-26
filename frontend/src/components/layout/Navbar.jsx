import { Link, useLocation } from 'react-router-dom'
import { Menu, User } from 'lucide-react'
import NotificationBell from '../NotificationBell'
import { useAuth } from '../../context/AuthContext'

const PAGE_TITLES = {
  '/dashboard': 'Dashboard',
  '/cards': 'My Cards',
  '/cards/new': 'Add Credit Card',
  '/payments': 'Payments',
  '/payments/new': 'Add Payment',
  '/payments/history': 'Payment History',
  '/upcoming': 'Upcoming Payments',
  '/reminders': 'Reminders',
  '/reminders/settings': 'Reminder Settings',
  '/notifications': 'Notification Center',
  '/insights': 'Credit Insights',
  '/ai-assistant': 'AI Assistant',
  '/settings': 'Settings',
  '/profile': 'Profile',
}

function Navbar({ onMenuClick }) {
  const { user } = useAuth()
  const { pathname } = useLocation()

  const title =
    PAGE_TITLES[pathname] ||
    (pathname.startsWith('/cards/') ? 'Card Details' : 'CreditGuard')

  const initials = (user?.full_name || 'U')
    .split(' ')
    .map((part) => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)

  const isDemo = user?.email?.toLowerCase() === 'demo@creditguard.app'

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onMenuClick}
          aria-label="Open navigation menu"
          className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>
        <h1 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
          {title}
        </h1>
        {isDemo && (
          <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-amber-800">
            Demo Mode
          </span>
        )}
      </div>

      <div className="flex items-center gap-3">
        <NotificationBell />

        <Link
          to="/settings"
          className="flex items-center gap-2.5 rounded-full border border-slate-200 bg-slate-50 py-1 pl-1 pr-3 text-sm transition hover:bg-slate-100"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white">
            {initials || <User className="h-3.5 w-3.5" />}
          </span>
          <span className="hidden max-w-[140px] truncate font-medium text-slate-800 sm:inline">
            {user?.full_name || 'Account'}
          </span>
        </Link>
      </div>
    </header>
  )
}

export default Navbar
