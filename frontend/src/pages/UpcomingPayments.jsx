import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bell, Calendar, Clock, Loader2, X } from 'lucide-react'
import { extractApiError, getPayments } from '../services/api'

function formatINR(value) {
  const num = Number(value || 0)
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(num)
}

function getDueBadge(dueDateStr) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const due = new Date(`${dueDateStr}T00:00:00`)
  const diffDays = Math.round((due - today) / 86400000)

  if (diffDays < 0) return { label: `Overdue by ${Math.abs(diffDays)} day(s)`, cls: 'bg-rose-600 text-white' }
  if (diffDays === 0) return { label: 'Due Today', cls: 'bg-rose-500 text-white' }
  if (diffDays === 1) return { label: 'Due Tomorrow', cls: 'bg-rose-500/90 text-white' }
  return { label: `Due in ${diffDays} Days`, cls: 'bg-pink-600/90 text-white' }
}

/**
 * Dark-themed Upcoming Payments screen inspired by the uploaded reference UI.
 */
function UpcomingPayments() {
  const [payments, setPayments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showIntro, setShowIntro] = useState(true)

  const loadUpcoming = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await getPayments()
      const active = data.filter(
        (p) => p.payment_status === 'PENDING' || p.payment_status === 'OVERDUE'
      )
      active.sort((a, b) => new Date(a.due_date) - new Date(b.due_date))
      setPayments(active)
    } catch (err) {
      setError(extractApiError(err, 'Failed to load upcoming payments.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadUpcoming()
  }, [loadUpcoming])

  return (
    <div className="mx-auto max-w-2xl space-y-5 rounded-3xl bg-slate-950 p-6 text-white shadow-xl">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight">Upcoming Payments</h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Smart alerts for credit card bills, EMIs &amp; scheduled dues
          </p>
        </div>
        <Link
          to="/reminders/settings"
          className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-semibold text-teal-400 transition hover:bg-slate-800"
        >
          Reminder Settings
        </Link>
      </div>

      {showIntro && (
        <div className="relative rounded-2xl border border-teal-500/30 bg-slate-900 p-5">
          <button
            type="button"
            onClick={() => setShowIntro(false)}
            aria-label="Close reminder banner"
            className="absolute right-3 top-3 text-slate-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-teal-500/20 text-teal-400">
              <Clock className="h-6 w-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Introducing Reminders</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">
                Get notified about upcoming payouts automatically &mdash; credit card bills,
                loan EMIs, and scheduled dues before they become overdue.
              </p>
              <button
                type="button"
                onClick={() => setShowIntro(false)}
                className="mt-3 rounded-full bg-teal-600 px-5 py-1.5 text-xs font-semibold text-white transition hover:bg-teal-500"
              >
                Continue
              </button>
            </div>
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-950/60 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex items-center gap-3 py-10 text-sm text-slate-300">
          <Loader2 className="h-5 w-5 animate-spin text-teal-400" />
          Loading upcoming payments...
        </div>
      ) : payments.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-10 text-center">
          <Bell className="mx-auto h-9 w-9 text-slate-600" />
          <p className="mt-3 text-sm font-semibold text-slate-200">No upcoming dues</p>
          <p className="mt-1 text-xs text-slate-400">
            Add a payment to automatically track upcoming reminders.
          </p>
          <Link
            to="/payments/new"
            className="mt-4 inline-block rounded-full bg-teal-600 px-5 py-2 text-xs font-semibold text-white hover:bg-teal-500"
          >
            Add Payment
          </Link>
        </div>
      ) : (
        <div className="divide-y divide-slate-800">
          {payments.map((payment) => {
            const badge = getDueBadge(payment.due_date)
            return (
              <div
                key={payment.id}
                className="flex items-start justify-between gap-4 py-5"
              >
                <div className="space-y-2.5">
                  <span
                    className={`inline-block rounded-full px-3 py-0.5 text-[11px] font-semibold ${badge.cls}`}
                  >
                    {badge.label}
                  </span>

                  <div>
                    <h3 className="text-base font-semibold text-white">
                      {payment.payment_title}
                    </h3>
                    <p className="mt-0.5 text-2xl font-bold text-rose-400">
                      {formatINR(payment.amount)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-600 px-3 py-1 font-medium text-white">
                      <Calendar className="h-3.5 w-3.5" />
                      Due on {payment.due_date}
                    </span>
                    <span className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-slate-300">
                      {payment.payment_type.replace('_', ' ')}
                    </span>
                  </div>
                </div>

                <Link
                  to="/reminders"
                  title="Manage reminders"
                  className="mt-4 flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-teal-500/60 bg-teal-500/10 text-teal-400 transition hover:bg-teal-500/20"
                >
                  <Bell className="h-5 w-5" />
                </Link>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default UpcomingPayments
