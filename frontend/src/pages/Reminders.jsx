import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bell, CheckCheck, Settings } from 'lucide-react'
import ConfirmDialog from '../components/common/ConfirmDialog'
import EmptyState from '../components/common/EmptyState'
import ErrorMessage from '../components/common/ErrorMessage'
import LoadingSpinner from '../components/common/LoadingSpinner'
import ReminderCard from '../components/reminders/ReminderCard'
import { extractApiError } from '../services/api'
import {
  cancelScheduledReminder,
  fetchInbox,
  fetchReminders,
  markInboxAllRead,
  markInboxItemRead,
} from '../services/reminderService'
import { formatRelativeTime } from '../utils/format'

const TABS = [
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'due_today', label: 'Due Today' },
  { key: 'overdue', label: 'Overdue' },
  { key: 'completed', label: 'Completed' },
]

function Reminders() {
  const [tab, setTab] = useState('upcoming')
  const [reminders, setReminders] = useState([])
  const [inbox, setInbox] = useState({ unread_count: 0, items: [] })
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [cancelTarget, setCancelTarget] = useState(null)
  const [cancelling, setCancelling] = useState(false)

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [allReminders, inboxData] = await Promise.all([
        fetchReminders(),
        fetchInbox(),
      ])
      setReminders(allReminders)
      setInbox(inboxData)
    } catch (err) {
      setError(extractApiError(err, 'Failed to load reminders.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const filteredReminders = reminders.filter((r) => {
    if (tab === 'upcoming') {
      return r.reminder_type === 'UPCOMING' && r.reminder_status === 'SCHEDULED'
    }
    if (tab === 'due_today') {
      return r.reminder_type === 'DUE_TODAY' && r.reminder_status !== 'CANCELLED'
    }
    if (tab === 'overdue') {
      return r.reminder_type === 'OVERDUE' && r.reminder_status !== 'CANCELLED'
    }
    return r.reminder_status === 'SENT' || r.reminder_status === 'CANCELLED'
  })

  const confirmCancel = async () => {
    if (!cancelTarget) return
    setCancelling(true)
    setMessage('')
    setError('')
    try {
      await cancelScheduledReminder(cancelTarget.id)
      setMessage('Reminder cancelled successfully.')
      setCancelTarget(null)
      await loadData()
    } catch (err) {
      setError(extractApiError(err, 'Failed to cancel reminder.'))
    } finally {
      setCancelling(false)
    }
  }

  const handleMarkRead = async (id) => {
    try {
      await markInboxItemRead(id)
      await loadData()
    } catch (err) {
      setError(extractApiError(err, 'Failed to mark notification as read.'))
    }
  }

  const handleMarkAllRead = async () => {
    try {
      await markInboxAllRead()
      setMessage('All in-app notifications marked as read.')
      await loadData()
    } catch (err) {
      setError(extractApiError(err, 'Failed to mark notifications as read.'))
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">
            Reminders &amp; Alerts
          </h2>
          <p className="text-sm text-slate-500">
            Track upcoming, due-today, overdue, and completed payment reminders.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/upcoming"
            className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Upcoming Timeline
          </Link>
          <Link
            to="/settings"
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
          >
            <Settings className="h-4 w-4" />
            Preferences
          </Link>
        </div>
      </div>

      {/* Category Tabs */}
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${
              tab === t.key
                ? t.key === 'overdue'
                  ? 'bg-rose-600 text-white'
                  : 'bg-slate-900 text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {message && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {message}
        </div>
      )}
      {error && <ErrorMessage message={error} onRetry={loadData} />}

      {loading ? (
        <LoadingSpinner message="Loading reminders..." />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Reminders list */}
          <div className="space-y-3 lg:col-span-7">
            {filteredReminders.length === 0 ? (
              <EmptyState
                icon={Bell}
                title={`No ${tab.replace('_', ' ')} reminders`}
                description="Smart reminders are generated automatically for your unpaid bills and EMIs."
              />
            ) : (
              filteredReminders.map((rem) => (
                <ReminderCard
                  key={rem.id}
                  reminder={rem}
                  onCancel={(item) => setCancelTarget(item)}
                />
              ))
            )}
          </div>

          {/* In-App Notifications Panel */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  In-App Notifications
                </h3>
                <p className="text-xs text-slate-500">
                  {inbox.unread_count} unread alert(s)
                </p>
              </div>
              {inbox.unread_count > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  Mark all read
                </button>
              )}
            </div>

            {inbox.items.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">
                No in-app notifications yet.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {inbox.items.slice(0, 6).map((item) => (
                  <li key={item.id} className="py-3">
                    <button
                      type="button"
                      onClick={() => !item.is_read && handleMarkRead(item.id)}
                      className="flex w-full items-start justify-between gap-2 text-left"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="truncate text-sm font-semibold text-slate-900">
                            {item.title}
                          </p>
                          {!item.is_read && (
                            <span className="h-2 w-2 shrink-0 rounded-full bg-blue-600" />
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500">{item.message}</p>
                      </div>
                      <span className="shrink-0 text-[11px] text-slate-400">
                        {formatRelativeTime(item.created_at)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-3 border-t border-slate-100 pt-3 text-right">
              <Link
                to="/notifications"
                className="text-xs font-semibold text-blue-600 hover:underline"
              >
                Open full inbox &rarr;
              </Link>
            </div>
          </section>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Cancel Scheduled Reminder"
        message={`Cancel reminder "${cancelTarget?.reminder_title}"?`}
        confirmLabel="Cancel Reminder"
        loading={cancelling}
        onConfirm={confirmCancel}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  )
}

export default Reminders
