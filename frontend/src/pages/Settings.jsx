import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Bell,
  Check,
  CheckCircle2,
  Globe,
  Loader2,
  LogOut,
  Mail,
  ShieldAlert,
  ShieldCheck,
  User,
} from 'lucide-react'
import ConfirmDialog from '../components/common/ConfirmDialog'
import ErrorMessage from '../components/common/ErrorMessage'
import LoadingSpinner from '../components/common/LoadingSpinner'
import StatusBadge from '../components/common/StatusBadge'
import { useAuth } from '../context/AuthContext'
import { extractApiError } from '../services/api'
import { fetchPreferences, savePreferences } from '../services/reminderService'

const DAY_OPTIONS = [
  { day: 7, label: '7 days before', hint: 'Early heads-up' },
  { day: 3, label: '3 days before', hint: 'Plan funds' },
  { day: 1, label: '1 day before', hint: 'Urgent alert' },
  { day: 0, label: 'On due date', hint: 'Due today' },
]

function ToggleSwitch({ id, checked, onChange, label, description, icon: Icon }) {
  return (
    <label
      htmlFor={id}
      className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/60 p-4 transition hover:border-slate-300 hover:bg-slate-50"
    >
      <div className="flex items-start gap-3">
        {Icon && (
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-slate-700 shadow-xs ring-1 ring-slate-200">
            <Icon className="h-4 w-4" />
          </div>
        )}
        <div>
          <p className="text-sm font-semibold text-slate-900">{label}</p>
          {description && (
            <p className="mt-0.5 text-xs text-slate-500">{description}</p>
          )}
        </div>
      </div>

      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
          checked ? 'bg-blue-600' : 'bg-slate-300'
        }`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform ${
            checked ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </button>
    </label>
  )
}

function Settings() {
  const { user, updateProfile, deactivate, logout } = useAuth()
  const navigate = useNavigate()

  const [fullName, setFullName] = useState(user?.full_name || '')
  const [prefs, setPrefs] = useState({
    email_enabled: true,
    in_app_enabled: true,
    reminder_days: [7, 3, 1, 0],
    preferred_timezone: 'Asia/Kolkata',
  })
  const [loadingPrefs, setLoadingPrefs] = useState(true)
  const [savingProfile, setSavingProfile] = useState(false)
  const [savingPrefs, setSavingPrefs] = useState(false)
  const [showDeactivate, setShowDeactivate] = useState(false)
  const [deactivating, setDeactivating] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    setFullName(user?.full_name || '')
  }, [user])

  useEffect(() => {
    let active = true
    fetchPreferences()
      .then((data) => {
        if (active) setPrefs(data)
      })
      .catch((err) => {
        if (active) setError(extractApiError(err, 'Failed to load preferences.'))
      })
      .finally(() => {
        if (active) setLoadingPrefs(false)
      })
    return () => {
      active = false
    }
  }, [])

  const initials = (user?.full_name || 'U')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)

  const handleProfileSave = async (e) => {
    e.preventDefault()
    setSavingProfile(true)
    setMessage('')
    setError('')
    try {
      await updateProfile({ full_name: fullName })
      setMessage('Profile updated successfully.')
    } catch (err) {
      setError(extractApiError(err, 'Failed to update profile.'))
    } finally {
      setSavingProfile(false)
    }
  }

  const toggleDay = (day) => {
    setPrefs((prev) => {
      const exists = prev.reminder_days.includes(day)
      const next = exists
        ? prev.reminder_days.filter((d) => d !== day)
        : [...prev.reminder_days, day].sort((a, b) => b - a)
      return { ...prev, reminder_days: next }
    })
  }

  const handlePrefsSave = async (e) => {
    e.preventDefault()
    setMessage('')
    setError('')
    if (prefs.reminder_days.length === 0) {
      setError('Select at least one reminder schedule day.')
      return
    }
    setSavingPrefs(true)
    try {
      const updated = await savePreferences({
        email_enabled: prefs.email_enabled,
        in_app_enabled: prefs.in_app_enabled,
        reminder_days: prefs.reminder_days,
        preferred_timezone: prefs.preferred_timezone,
      })
      setPrefs(updated)
      setMessage('Notification and timezone preferences saved.')
    } catch (err) {
      setError(extractApiError(err, 'Failed to save preferences.'))
    } finally {
      setSavingPrefs(false)
    }
  }

  const handleLogout = async () => {
    await logout()
    navigate('/login', { replace: true })
  }

  const handleDeactivate = async () => {
    setDeactivating(true)
    try {
      await deactivate()
      navigate('/login', {
        replace: true,
        state: { message: 'Your account has been deactivated.' },
      })
    } catch (err) {
      setError(extractApiError(err, 'Failed to deactivate account.'))
    } finally {
      setDeactivating(false)
      setShowDeactivate(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">
            Account &amp; Notification Settings
          </h2>
          <p className="text-sm text-slate-500">
            Manage your profile details, reminder schedule, alert channels, and timezone.
          </p>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>

      {message && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          {message}
        </div>
      )}
      {error && <ErrorMessage message={error} />}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column: Profile + Account Safety */}
        <div className="space-y-6 lg:col-span-5">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-5">
              <div className="flex items-center gap-3.5">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-slate-900 text-base font-bold text-white">
                  {initials}
                </div>
                <div className="min-w-0">
                  <h3 className="truncate text-base font-bold text-slate-900">
                    {user?.full_name || 'Account Profile'}
                  </h3>
                  <p className="truncate text-xs text-slate-500">{user?.email}</p>
                </div>
              </div>
              <StatusBadge status={user?.is_active ? 'ACTIVE' : 'INACTIVE'} />
            </div>

            <form onSubmit={handleProfileSave} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="full_name"
                  className="flex items-center gap-1.5 text-sm font-semibold text-slate-700"
                >
                  <User className="h-4 w-4 text-slate-400" />
                  Full Name
                </label>
                <input
                  id="full_name"
                  type="text"
                  required
                  minLength={2}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700">
                  Email Address
                </label>
                <input
                  type="email"
                  disabled
                  value={user?.email || ''}
                  className="mt-1.5 w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-500"
                />
              </div>

              <div className="pt-1">
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-60"
                >
                  {savingProfile && <Loader2 className="h-4 w-4 animate-spin" />}
                  Save Profile
                </button>
              </div>
            </form>
          </section>

          <section className="rounded-2xl border border-rose-200 bg-rose-50/70 p-6">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
                <ShieldAlert className="h-5 w-5" />
              </div>
              <div className="flex-1">
                <h3 className="text-sm font-bold text-rose-900">Deactivate Account</h3>
                <p className="mt-1 text-xs leading-relaxed text-rose-700">
                  Disables sign-in immediately while safely preserving your tracked card and
                  payment history.
                </p>
                <button
                  type="button"
                  onClick={() => setShowDeactivate(true)}
                  className="mt-4 rounded-xl border border-rose-300 bg-white px-4 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
                >
                  Deactivate Account
                </button>
              </div>
            </div>
          </section>
        </div>

        {/* Right Column: Notification & Timezone Preferences */}
        <div className="flex flex-col lg:col-span-7">
          <section className="flex flex-1 flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div>
              <div className="flex items-center gap-3 border-b border-slate-100 pb-5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
                  <Bell className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Notification &amp; Reminder Preferences
                  </h3>
                  <p className="text-xs text-slate-500">
                    Choose how and when CreditGuard alerts you before payment due dates.
                  </p>
                </div>
              </div>

              {loadingPrefs ? (
                <div className="py-6">
                  <LoadingSpinner message="Loading preferences..." />
                </div>
              ) : (
                <form id="prefs-form" onSubmit={handlePrefsSave} className="mt-5 space-y-6">
                  <div className="space-y-3">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Delivery Channels
                    </p>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <ToggleSwitch
                        id="in_app_enabled"
                        icon={Bell}
                        label="In-App Alerts"
                        description="Inbox & header bell"
                        checked={prefs.in_app_enabled}
                        onChange={(val) =>
                          setPrefs((p) => ({ ...p, in_app_enabled: val }))
                        }
                      />
                      <ToggleSwitch
                        id="email_enabled"
                        icon={Mail}
                        label="Email Alerts"
                        description="Via configured SMTP"
                        checked={prefs.email_enabled}
                        onChange={(val) =>
                          setPrefs((p) => ({ ...p, email_enabled: val }))
                        }
                      />
                    </div>
                  </div>

                  <div>
                    <p className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                      Reminder Schedule Lead Days
                    </p>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      {DAY_OPTIONS.map(({ day, label, hint }) => {
                        const selected = prefs.reminder_days.includes(day)
                        return (
                          <button
                            key={day}
                            type="button"
                            onClick={() => toggleDay(day)}
                            className={`flex flex-col items-start rounded-xl border p-3 text-left transition ${
                              selected
                                ? 'border-blue-600 bg-blue-50/80 ring-1 ring-blue-600/20'
                                : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                            }`}
                          >
                            <div className="flex w-full items-center justify-between">
                              <span
                                className={`text-xs font-bold ${
                                  selected ? 'text-blue-700' : 'text-slate-800'
                                }`}
                              >
                                {label}
                              </span>
                              {selected && (
                                <Check className="h-3.5 w-3.5 text-blue-600" />
                              )}
                            </div>
                            <span className="mt-1 text-[11px] text-slate-500">
                              {hint}
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="preferred_timezone"
                      className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500"
                    >
                      <Globe className="h-3.5 w-3.5" />
                      Preferred Timezone
                    </label>
                    <select
                      id="preferred_timezone"
                      value={prefs.preferred_timezone}
                      onChange={(e) =>
                        setPrefs((p) => ({ ...p, preferred_timezone: e.target.value }))
                      }
                      className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                    >
                      <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                      <option value="UTC">UTC</option>
                      <option value="America/New_York">America/New_York (EST/EDT)</option>
                      <option value="Europe/London">Europe/London (GMT/BST)</option>
                    </select>
                  </div>
                </form>
              )}
            </div>

            {!loadingPrefs && (
              <div className="mt-6 flex justify-end border-t border-slate-100 pt-4">
                <button
                  type="submit"
                  form="prefs-form"
                  disabled={savingPrefs}
                  className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700 disabled:opacity-60"
                >
                  {savingPrefs && <Loader2 className="h-4 w-4 animate-spin" />}
                  Save Preferences
                </button>
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Security & Privacy Protection Summary */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Security &amp; Privacy Protection
            </h3>
            <p className="text-xs text-slate-500">
              Active safeguards protecting your CreditGuard account and tracked records.
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Authentication
            </p>
            <p className="mt-1 text-sm font-semibold text-slate-900">
              Argon2 + HttpOnly Session
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Passwords are salted and hashed with Argon2; tokens stay out of localStorage.
            </p>
          </div>

          <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Data Privacy
            </p>
            <p className="mt-1 text-sm font-semibold text-slate-900">
              Non-Custodial Tracking
            </p>
            <p className="mt-1 text-xs text-slate-500">
              CreditGuard never stores card numbers, CVVs, PINs, OTPs, or bank logins.
            </p>
          </div>

          <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Account Isolation
            </p>
            <p className="mt-1 text-sm font-semibold text-slate-900">
              Strict User Scoping
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Cards, payments, reminders, and AI chats are isolated to your account ID.
            </p>
          </div>
        </div>
      </section>

      <ConfirmDialog
        open={showDeactivate}
        title="Deactivate CreditGuard Account"
        message="Are you sure you want to deactivate your account? You will be logged out immediately."
        confirmLabel="Confirm Deactivation"
        loading={deactivating}
        onConfirm={handleDeactivate}
        onCancel={() => setShowDeactivate(false)}
      />
    </div>
  )
}

export default Settings
