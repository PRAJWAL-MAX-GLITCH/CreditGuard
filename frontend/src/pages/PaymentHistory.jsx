import { useCallback, useEffect, useState } from 'react'
import { History } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import EmptyState from '../components/common/EmptyState'
import ErrorMessage from '../components/common/ErrorMessage'
import LoadingSpinner from '../components/common/LoadingSpinner'
import ChartCard from '../components/dashboard/ChartCard'
import PaymentTable from '../components/payments/PaymentTable'
import { extractApiError } from '../services/api'
import { fetchPaymentHistory } from '../services/paymentService'
import { formatCurrency, groupPaymentsByMonth } from '../utils/format'

function PaymentHistory() {
  const [filters, setFilters] = useState({
    payment_status: '',
    payment_type: '',
    start_date: '',
    end_date: '',
  })
  const [page, setPage] = useState(1)
  const [data, setData] = useState({ items: [], total: 0, page: 1, total_pages: 1 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadHistory = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const params = { page, page_size: 10 }
      if (filters.payment_status) params.payment_status = filters.payment_status
      if (filters.payment_type) params.payment_type = filters.payment_type
      if (filters.start_date) params.start_date = filters.start_date
      if (filters.end_date) params.end_date = filters.end_date

      const result = await fetchPaymentHistory(params)
      setData(result)
    } catch (err) {
      setError(extractApiError(err, 'Failed to load payment history.'))
    } finally {
      setLoading(false)
    }
  }, [filters, page])

  useEffect(() => {
    loadHistory()
  }, [loadHistory])

  const handleFilterChange = (event) => {
    setFilters((prev) => ({ ...prev, [event.target.name]: event.target.value }))
    setPage(1)
  }

  const monthlyAnalytics = groupPaymentsByMonth(data.items)

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">
          Payment History &amp; Analytics
        </h2>
        <p className="text-sm text-slate-500">
          Review past payments, filter by date or status, and inspect monthly totals.
        </p>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
        <select
          name="payment_status"
          value={filters.payment_status}
          onChange={handleFilterChange}
          aria-label="Filter by status"
          className="rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
        >
          <option value="">All Statuses</option>
          <option value="PAID">Paid</option>
          <option value="PENDING">Pending</option>
          <option value="OVERDUE">Overdue</option>
          <option value="CANCELLED">Cancelled</option>
        </select>

        <select
          name="payment_type"
          value={filters.payment_type}
          onChange={handleFilterChange}
          aria-label="Filter by type"
          className="rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
        >
          <option value="">All Types</option>
          <option value="CREDIT_CARD">Credit Card</option>
          <option value="EMI">EMI</option>
          <option value="OTHER">Other</option>
        </select>

        <input
          type="date"
          name="start_date"
          value={filters.start_date}
          onChange={handleFilterChange}
          aria-label="Start date"
          className="rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
        />

        <input
          type="date"
          name="end_date"
          value={filters.end_date}
          onChange={handleFilterChange}
          aria-label="End date"
          className="rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
        />
      </div>

      {error && <ErrorMessage message={error} onRetry={loadHistory} />}

      {loading ? (
        <LoadingSpinner message="Loading payment history..." />
      ) : data.items.length === 0 ? (
        <EmptyState
          icon={History}
          title="No payment history found"
          description="No records matched your selected filters."
        />
      ) : (
        <>
          <ChartCard
            title="Monthly Payment Analytics"
            subtitle="Breakdown of filtered payments by month"
          >
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyAnalytics}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(val) => formatCurrency(val)} />
                  <Bar dataKey="paid" name="Paid" fill="#0d9488" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="pending" name="Pending" fill="#2563eb" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="overdue" name="Overdue" fill="#e11d48" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>

          <PaymentTable payments={data.items} showActions={false} />

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 text-sm text-slate-600 shadow-sm">
            <span>
              Total: <strong>{data.total}</strong> &middot; Page{' '}
              <strong>{data.page}</strong> of <strong>{data.total_pages}</strong>
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="rounded-lg border border-slate-300 px-3.5 py-1.5 font-medium transition hover:bg-slate-50 disabled:opacity-50"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= data.total_pages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-lg border border-slate-300 px-3.5 py-1.5 font-medium transition hover:bg-slate-50 disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

export default PaymentHistory
