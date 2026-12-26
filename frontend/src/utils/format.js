export function formatCurrency(value) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(value || 0))
}

export function formatShortDate(dateValue) {
  if (!dateValue) return '—'
  const date = new Date(dateValue.length === 10 ? `${dateValue}T00:00:00` : dateValue)
  if (Number.isNaN(date.getTime())) return String(dateValue)
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

export function formatRelativeTime(isoString) {
  if (!isoString) return ''
  const diffMs = Date.now() - new Date(isoString).getTime()
  const mins = Math.max(1, Math.floor(diffMs / 60000))
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  return `${days}d ago`
}

export function groupPaymentsByMonth(payments = []) {
  const buckets = new Map()
  payments.forEach((p) => {
    const raw = p.paid_at || p.due_date || p.created_at
    if (!raw) return
    const d = new Date(raw.length === 10 ? `${raw}T00:00:00` : raw)
    if (Number.isNaN(d.getTime())) return
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    const label = d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' })
    const existing = buckets.get(key) || { key, month: label, paid: 0, pending: 0, overdue: 0 }
    const amt = Number(p.amount || 0)
    if (p.payment_status === 'PAID') existing.paid += amt
    else if (p.payment_status === 'OVERDUE' || p.is_overdue) existing.overdue += amt
    else if (p.payment_status === 'PENDING') existing.pending += amt
    buckets.set(key, existing)
  })
  return Array.from(buckets.values()).sort((a, b) => a.key.localeCompare(b.key))
}
