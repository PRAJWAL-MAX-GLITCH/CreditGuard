import { useCallback, useEffect, useState } from 'react'
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  ChevronRight,
  Clock,
  Loader2,
} from 'lucide-react'
import {
  clearNotifications,
  extractApiError,
  getNotificationInbox,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/api'

function formatRelativeTime(isoString) {
  const diffMs = Date.now() - new Date(isoString).getTime()
  const mins = Math.max(1, Math.floor(diffMs / 60000))
  if (mins < 60) return `${mins}m`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h`
  const days = Math.floor(hours / 24)
  return `${days}d`
}

function getTypeIcon(type) {
  if (type === 'OVERDUE') {
    return <AlertTriangle className="h-5 w-5 text-rose-500" />
  }
  if (type === 'DUE_TODAY') {
    return <Clock className="h-5 w-5 text-amber-500" />
  }
  return <CheckCircle2 className="h-5 w-5 text-emerald-500" />
}

/**
 * Clean inbox-style Notification Center matching the uploaded UI reference.
 */
function NotificationCenter() {
  const [inbox, setInbox] = useState({ unread_count: 0, items: [] })
  const [filter, setFilter] = useState('all') // 'all' | 'unread'
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const loadInbox = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await getNotificationInbox()
      setInbox(data)
    } catch (err) {
      setError(extractApiError(err, 'Failed to load notifications.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadInbox()
  }, [loadInbox])

  const handleMarkRead = async (id) => {
    try {
      await markNotificationRead(id)
      await loadInbox()
    } catch (err) {
      setError(extractApiError(err, 'Could not mark notification as read.'))
    }
  }

  const handleMarkAllRead = async () => {
    setMessage('')
    try {
      await markAllNotificationsRead()
      setMessage('All notifications marked as read.')
      await loadInbox()
    } catch (err) {
      setError(extractApiError(err, 'Failed to mark all as read.'))
    }
  }

  const handleClearAll = async () => {
    if (!window.confirm('Clear all notifications from your inbox?')) return
    setMessage('')
    try {
      await clearNotifications()
      setMessage('Inbox cleared.')
      await loadInbox()
    } catch (err) {
      setError(extractApiError(err, 'Failed to clear notifications.'))
    }
  }

  const visibleItems =
    filter === 'unread' ? inbox.items.filter((i) => !i.is_read) : inbox.items

  return (
    <div className="mx-auto max-w-2xl rounded-3xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-100 p-6">
        <h2 className="text-xl font-bold text-slate-900">Inbox</h2>

        <div className="mt-4 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-semibold transition ${
              filter === 'all'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            Notifications
            <span
              className={`rounded-full px-2 py-0.5 text-xs ${
                filter === 'all'
                  ? 'bg-white/90 text-indigo-700'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {inbox.items.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setFilter('unread')}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-semibold transition ${
              filter === 'unread'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            Unread
            <span
              className={`rounded-full px-2 py-0.5 text-xs ${
                filter === 'unread'
                  ? 'bg-white/90 text-indigo-700'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {inbox.unread_count}
            </span>
          </button>
        </div>
      </div>

      {message && (
        <div className="mx-6 mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
          {message}
        </div>
      )}
      {error && (
        <div className="mx-6 mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="divide-y divide-slate-100">
        {loading ? (
          <div className="flex items-center gap-3 p-8 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
            Loading inbox...
          </div>
        ) : visibleItems.length === 0 ? (
          <div className="p-10 text-center">
            <Bell className="mx-auto h-10 w-10 text-slate-300" />
            <p className="mt-3 text-sm font-medium text-slate-700">You&apos;re all caught up!</p>
            <p className="mt-1 text-xs text-slate-500">No notifications to display.</p>
          </div>
        ) : (
          visibleItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => !item.is_read && handleMarkRead(item.id)}
              className={`flex w-full items-start gap-3 px-6 py-4 text-left transition hover:bg-slate-50 ${
                item.is_read ? 'bg-white' : 'bg-indigo-50/40'
              }`}
            >
              <div className="mt-0.5 shrink-0">{getTypeIcon(item.notification_type)}</div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate text-sm font-bold text-slate-900">{item.title}</p>
                  {!item.is_read && (
                    <span className="h-2 w-2 shrink-0 rounded-full bg-indigo-600" />
                  )}
                </div>
                <p className="mt-0.5 text-sm text-slate-500">{item.message}</p>
                <p className="mt-1.5 text-xs text-slate-400">
                  {formatRelativeTime(item.created_at)}
                </p>
              </div>
              <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-slate-400" />
            </button>
          ))
        )}
      </div>

      <div className="flex items-center justify-end gap-3 border-t border-slate-100 px-6 py-4">
        <button
          type="button"
          onClick={handleClearAll}
          disabled={inbox.items.length === 0}
          className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
        >
          Clear all
        </button>
        <button
          type="button"
          onClick={handleMarkAllRead}
          disabled={inbox.unread_count === 0}
          className="rounded-lg bg-indigo-50 px-4 py-2 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-100 disabled:opacity-50"
        >
          Mark as read
        </button>
      </div>
    </div>
  )
}

export default NotificationCenter
