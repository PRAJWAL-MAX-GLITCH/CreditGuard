import { Link, useNavigate } from 'react-router-dom'
import { ShieldCheck } from 'lucide-react'
import NotificationBell from '../components/NotificationBell'
import { useAuth } from '../context/AuthContext'

/**
 * Base application layout shared across CreditGuard pages.
 */
function MainLayout({ children }) {
  const { isAuthenticated, user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <Link to="/" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-slate-900">
                CreditGuard
              </h1>
              <p className="text-xs font-medium text-slate-500">
                Smart Payment Protection
              </p>
            </div>
          </Link>

          <nav className="flex flex-wrap items-center gap-2 text-sm font-medium">
            <Link
              to="/"
              className="rounded-lg px-2.5 py-1.5 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
            >
              Home
            </Link>

            {isAuthenticated ? (
              <>
                <Link
                  to="/cards"
                  className="rounded-lg px-2.5 py-1.5 text-slate-700 transition hover:bg-slate-100"
                >
                  Cards
                </Link>
                <Link
                  to="/payments"
                  className="rounded-lg px-2.5 py-1.5 text-slate-700 transition hover:bg-slate-100"
                >
                  Payments
                </Link>
                <Link
                  to="/upcoming"
                  className="rounded-lg px-2.5 py-1.5 text-slate-700 transition hover:bg-slate-100"
                >
                  Upcoming
                </Link>
                <Link
                  to="/reminders"
                  className="rounded-lg px-2.5 py-1.5 text-slate-700 transition hover:bg-slate-100"
                >
                  Reminders
                </Link>
                <NotificationBell />
                <Link
                  to="/profile"
                  className="rounded-lg px-2.5 py-1.5 text-emerald-700 transition hover:bg-emerald-50"
                >
                  {user?.full_name || 'Profile'}
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-slate-700 transition hover:bg-slate-50"
                >
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-lg px-3 py-1.5 text-slate-700 transition hover:bg-slate-100"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-white transition hover:bg-emerald-700"
                >
                  Register
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-10">
        {children}
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-5xl px-6 py-4 text-center text-xs text-slate-500">
          CreditGuard &mdash; &ldquo;Never miss a payment. Build healthier credit habits.&rdquo;
        </div>
      </footer>
    </div>
  )
}

export default MainLayout
