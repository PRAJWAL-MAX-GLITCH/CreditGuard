import { AlertTriangle, Bell, Clock, XCircle } from 'lucide-react'
import StatusBadge from '../common/StatusBadge'

function ReminderCard({ reminder, onCancel }) {
  const isOverdue = reminder.reminder_type === 'OVERDUE'
  const isDueToday = reminder.reminder_type === 'DUE_TODAY'

  const iconWrap = isOverdue
    ? 'bg-rose-100 text-rose-600'
    : isDueToday
    ? 'bg-amber-100 text-amber-600'
    : 'bg-blue-50 text-blue-600'

  const Icon = isOverdue ? AlertTriangle : isDueToday ? Clock : Bell

  return (
    <article
      className={`flex flex-wrap items-start justify-between gap-4 rounded-2xl border bg-white p-5 shadow-sm transition hover:shadow-md ${
        isOverdue ? 'border-rose-200' : 'border-slate-200'
      }`}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3.5">
        <div
          className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${iconWrap}`}
        >
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-slate-900">
            {reminder.reminder_title}
          </h3>
          <p className="mt-0.5 text-sm text-slate-600">
            {reminder.reminder_message}
          </p>
          <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
            <StatusBadge status={reminder.reminder_status} />
            <StatusBadge status={reminder.reminder_type} />
            <span className="text-slate-500">
              {new Date(reminder.reminder_date).toLocaleString('en-IN', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
          </div>
        </div>
      </div>

      {onCancel && reminder.reminder_status === 'SCHEDULED' && (
        <button
          type="button"
          onClick={() => onCancel(reminder)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
        >
          <XCircle className="h-3.5 w-3.5" />
          Cancel
        </button>
      )}
    </article>
  )
}

export default ReminderCard
