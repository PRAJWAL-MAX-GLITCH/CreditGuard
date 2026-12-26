const STATUS_STYLES = {
  PENDING: 'bg-amber-50 text-amber-700 ring-amber-200',
  PAID: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  OVERDUE: 'bg-rose-50 text-rose-700 ring-rose-200',
  CANCELLED: 'bg-slate-100 text-slate-600 ring-slate-200',
  SCHEDULED: 'bg-blue-50 text-blue-700 ring-blue-200',
  SENT: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  FAILED: 'bg-rose-50 text-rose-700 ring-rose-200',
  ACTIVE: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  INACTIVE: 'bg-slate-100 text-slate-600 ring-slate-200',
  UPCOMING: 'bg-blue-50 text-blue-700 ring-blue-200',
  DUE_TODAY: 'bg-amber-50 text-amber-700 ring-amber-200',
}

function StatusBadge({ status, label }) {
  const key = String(status || '').toUpperCase()
  const style = STATUS_STYLES[key] || 'bg-slate-100 text-slate-600 ring-slate-200'
  const text = label || key.replaceAll('_', ' ') || 'UNKNOWN'

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${style}`}
    >
      {text}
    </span>
  )
}

export default StatusBadge
