import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { History, Plus, Receipt, Search } from 'lucide-react'
import ConfirmDialog from '../components/common/ConfirmDialog'
import EmptyState from '../components/common/EmptyState'
import ErrorMessage from '../components/common/ErrorMessage'
import LoadingSpinner from '../components/common/LoadingSpinner'
import PaymentTable from '../components/payments/PaymentTable'
import { extractApiError } from '../services/api'
import {
  fetchPayments,
  markPaymentAsPaid,
  removePayment,
} from '../services/paymentService'
import { formatCurrency } from '../utils/format'

function Payments() {
  const [payments, setPayments] = useState([])
  const [statusFilter, setStatusFilter] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [dialogState, setDialogState] = useState({ type: null, payment: null })
  const [actionLoading, setActionLoading] = useState(false)

  const loadPayments = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const params = {}
      if (statusFilter) params.payment_status = statusFilter
      if (typeFilter) params.payment_type = typeFilter
      const data = await fetchPayments(params)
      setPayments(data)
    } catch (err) {
      setError(extractApiError(err, 'Failed to load payments.'))
    } finally {
      setLoading(false)
    }
  }, [statusFilter, typeFilter])

  useEffect(() => {
    loadPayments()
  }, [loadPayments])

  const filteredPayments = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return payments
    return payments.filter(
      (p) =>
        p.payment_title.toLowerCase().includes(q) ||
        (p.description && p.description.toLowerCase().includes(q))
    )
  }, [payments, search])

  const handleConfirmDialog = async () => {
    const { type, payment } = dialogState
    if (!payment) return

    setActionLoading(true)
    setMessage('')
    setError('')
    try {
      if (type === 'paid') {
        await markPaymentAsPaid(payment.id)
        setMessage(`"${payment.payment_title}" marked as paid.`)
      } else if (type === 'cancel') {
        await removePayment(payment.id)
        setMessage(`"${payment.payment_title}" cancelled.`)
      }
      setDialogState({ type: null, payment: null })
      await loadPayments()
    } catch (err) {
      setError(extractApiError(err, 'Could not complete payment action.'))
    } finally {
      setActionLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">
            Payments &amp; Bills
          </h2>
          <p className="text-sm text-slate-500">
            Track credit card bills, EMIs, and scheduled due dates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/payments/history"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <History className="h-4 w-4" />
            History
          </Link>
          <Link
            to="/payments/new"
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            Add Payment
          </Link>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title or notes..."
            aria-label="Search payments"
            className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-600"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by payment status"
          className="rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
        >
          <option value="">All Statuses</option>
          <option value="PENDING">Pending</option>
          <option value="OVERDUE">Overdue</option>
          <option value="PAID">Paid</option>
          <option value="CANCELLED">Cancelled</option>
        </select>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          aria-label="Filter by payment type"
          className="rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
        >
          <option value="">All Types</option>
          <option value="CREDIT_CARD">Credit Card</option>
          <option value="EMI">EMI</option>
          <option value="OTHER">Other</option>
        </select>
      </div>

      {message && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {message}
        </div>
      )}
      {error && <ErrorMessage message={error} onRetry={loadPayments} />}

      {loading ? (
        <LoadingSpinner message="Loading payment records..." />
      ) : filteredPayments.length === 0 ? (
        <EmptyState
          icon={Receipt}
          title="No matching payments"
          description="Try clearing filters or add a new credit card bill or EMI."
          action={
            <Link
              to="/payments/new"
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" />
              Add Payment
            </Link>
          }
        />
      ) : (
        <PaymentTable
          payments={filteredPayments}
          onMarkPaid={(payment) => setDialogState({ type: 'paid', payment })}
          onCancel={(payment) => setDialogState({ type: 'cancel', payment })}
        />
      )}

      <ConfirmDialog
        open={Boolean(dialogState.payment)}
        variant={dialogState.type === 'paid' ? 'primary' : 'danger'}
        title={
          dialogState.type === 'paid' ? 'Record Payment as Paid' : 'Cancel Payment'
        }
        message={
          dialogState.type === 'paid'
            ? `Record "${dialogState.payment?.payment_title}" (${formatCurrency(
                dialogState.payment?.amount
              )}) as PAID? This updates your tracked balance and does not transfer real money.`
            : `Cancel "${dialogState.payment?.payment_title}"?`
        }
        confirmLabel={dialogState.type === 'paid' ? 'Mark Paid' : 'Cancel Payment'}
        loading={actionLoading}
        onConfirm={handleConfirmDialog}
        onCancel={() => setDialogState({ type: null, payment: null })}
      />
    </div>
  )
}

export default Payments
