import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bell } from 'lucide-react'
import { getNotificationInbox } from '../services/api'

/**
 * Header notification bell showing unread in-app notification count.
 */
function NotificationBell() {
  const [unreadCount, setUnreadCount] = useState(0)

  useEffect(() => {
    let active = true
    async function loadCount() {
      try {
        const data = await getNotificationInbox()
        if (active) setUnreadCount(data.unread_count || 0)
      } catch {
        // Silently ignore if backend is briefly unreachable
      }
    }
    loadCount()
    const interval = setInterval(loadCount, 30000)
    return () => {
      active = false
      clearInterval(interval)
    }
  }, [])

  return (
    <Link
      to="/notifications"
      aria-label="Notifications"
      className="relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-100"
    >
      <Bell className="h-4 w-4" />
      {unreadCount > 0 && (
        <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-indigo-600 px-1 text-[10px] font-bold text-white">
          {unreadCount > 9 ? '9+' : unreadCount}
        </span>
      )}
    </Link>
  )
}

export default NotificationBell
