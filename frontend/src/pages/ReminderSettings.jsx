import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, Loader2, Settings } from 'lucide-react'
import {
  extractApiError,
  getNotificationPreferences,
  updateNotificationPreferences,
} from '../services/api'

const DAY_OPTIONS = [
  { day: 7, label: '7 days before' },
  { day: 3, label: '3 days before' },
  { day: 1, label: '1 day before' },
  { day: 0, label: 'On due date' },
]

function ReminderSettings() {
  const [prefs, setPrefs] = useState({
    email_enabled: true,
    in_app_enabled: true,
    reminder_days: [7, 3, 1, 0],
    preferred_timezone: 'Asia/Kolkata',
  })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    getNotificationPreferences()
      .then((data) => {
        if (active) setPrefs(data)
      })
      .catch((err) => {
        if (active) setError(extractApiError(err, 'Failed to load preferences.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const toggleDay = (day) => {
    setPrefs((prev) => {
      const exists = prev.reminder_days.includes(day)
      const next = exists
        ? prev.reminder_days.filter((d) => d !== day)
        : [...prev.reminder_days, day].sort((a, b) => b - a)
      return { ...prev, reminder_days: next }
    })
  }

  const handleSave = async (event) => {
    event.preventDefault()
    setError('')
    setMessage('')
    if (prefs.reminder_days.length === 0) {
      setError('Select at least one reminder schedule day.')
      return
    }
    setSaving(true)
    try {
      const updated = await updateNotificationPreferences({
        email_enabled: prefs.email_enabled,
        in_app_enabled: prefs.in_app_enabled,
        reminder_days: prefs.reminder_days,
        preferred_timezone: prefs.preferred_timezone,
      })
      setPrefs(updated)
      setMessage('Notification preferences saved.')
    } catch (err) {
      setError(extractApiError(err, 'Failed to update preferences.'))
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-600">
        <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
        Loading preferences...
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <Link
        to="/reminders"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Reminders
      </Link>

      <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
            <Settings className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900">Reminder Preferences</h2>
            <p className="text-sm text-slate-500">
              Configure when and how CreditGuard notifies you.
            </p>
          </div>
        </div>

        {message && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            {message}
          </div>
        )}
        {error && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-6">
          <div className="space-y-3">
            <p className="text-sm font-semibold text-slate-800">Notification Channels</p>
            <label className="flex items-center justify-between rounded-xl border border-slate-200 p-3.5 text-sm">
              <span>In-App Notifications</span>
              <input
                type="checkbox"
                checked={prefs.in_app_enabled}
                onChange={(e) => setPrefs((p) => ({ ...p, in_app_enabled: e.target.checked }))}
                className="h-4 w-4 accent-emerald-600"
              />
            </label>
            <label className="flex items-center justify-between rounded-xl border border-slate-200 p-3.5 text-sm">
              <span>Email Notifications (SMTP)</span>
              <input
                type="checkbox"
                checked={prefs.email_enabled}
                onChange={(e) => setPrefs((p) => ({ ...p, email_enabled: e.target.checked }))}
                className="h-4 w-4 accent-emerald-600"
              />
            </label>
          </div>

          <div>
            <p className="mb-2 text-sm font-semibold text-slate-800">Reminder Schedule</p>
            <div className="grid grid-cols-2 gap-2.5">
              {DAY_OPTIONS.map(({ day, label }) => {
                const selected = prefs.reminder_days.includes(day)
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => toggleDay(day)}
                    className={`rounded-lg border px-3 py-2 text-sm font-medium transition ${
                      selected
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {label}
                  </button>
                )
              })}
            </div>
          </div>

          <div>
            <label htmlFor="preferred_timezone" className="block text-sm font-semibold text-slate-800">
              Preferred Timezone
            </label>
            <select
              id="preferred_timezone"
              value={prefs.preferred_timezone}
              onChange={(e) =>
                setPrefs((p) => ({ ...p, preferred_timezone: e.target.value }))
              }
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600"
            >
              <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
              <option value="UTC">UTC</option>
              <option value="America/New_York">America/New_York (EST/EDT)</option>
              <option value="Europe/London">Europe/London (GMT/BST)</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Save Preferences
          </button>
        </form>
      </div>
    </div>
  )
}

export default ReminderSettings
