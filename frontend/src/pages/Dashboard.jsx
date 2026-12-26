import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Clock,
  CreditCard as CardIcon,
  Percent,
  Plus,
  ShieldCheck,
  Wallet,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import EmptyState from '../components/common/EmptyState'
import ErrorMessage from '../components/common/ErrorMessage'
import LoadingSpinner from '../components/common/LoadingSpinner'
import StatusBadge from '../components/common/StatusBadge'
import ChartCard from '../components/dashboard/ChartCard'
import StatCard from '../components/dashboard/StatCard'
import { useAuth } from '../context/AuthContext'
import { extractApiError } from '../services/api'
import { fetchCards } from '../services/cardService'
import { fetchDashboardSummary, fetchPayments } from '../services/paymentService'
import { fetchInbox, fetchUpcomingReminders } from '../services/reminderService'
import {
  formatCurrency,
  formatRelativeTime,
  formatShortDate,
  groupPaymentsByMonth,
} from '../utils/format'

function Dashboard() {
  const { user } = useAuth()
  const isDemo = user?.email?.toLowerCase() === 'demo@creditguard.app'
  const [summary, setSummary] = useState(null)
  const [cards, setCards] = useState([])
  const [payments, setPayments] = useState([])
  const [reminders, setReminders] = useState([])
  const [inbox, setInbox] = useState({ unread_count: 0, items: [] })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadDashboard = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [sumData, cardsData, paymentsData, remData, inboxData] =
        await Promise.all([
          fetchDashboardSummary(),
          fetchCards(),
          fetchPayments(),
          fetchUpcomingReminders(),
          fetchInbox(),
        ])
      setSummary(sumData)
      setCards(cardsData)
      setPayments(paymentsData)
      setReminders(remData)
      setInbox(inboxData)
    } catch (err) {
      setError(extractApiError(err, 'Failed to load dashboard data.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadDashboard()
  }, [loadDashboard])

  if (loading) {
    return <LoadingSpinner message="Loading your financial dashboard..." />
  }

  if (error) {
    return <ErrorMessage message={error} onRetry={loadDashboard} />
  }

  const utilization = Number(summary?.utilization_percentage || 0)
  const totalOutstanding = Number(summary?.total_outstanding || 0)
  const availableCredit = Number(summary?.available_credit || 0)

  const utilizationChartData =
    totalOutstanding + availableCredit > 0
      ? [
          { name: 'Used', value: totalOutstanding, color: '#2563eb' },
          { name: 'Available', value: availableCredit, color: '#0d9488' },
        ]
      : [{ name: 'No Limit', value: 1, color: '#cbd5e1' }]

  const monthlyData = groupPaymentsByMonth(payments)

  const upcomingPayments = payments
    .filter((p) => p.payment_status === 'PENDING' || p.payment_status === 'OVERDUE')
    .sort((a, b) => new Date(a.due_date) - new Date(b.due_date))
    .slice(0, 4)

  const recentTransactions = payments.slice(0, 5)

  const statusCounts = {
    PAID: payments.filter((p) => p.payment_status === 'PAID').length,
    PENDING: payments.filter((p) => p.payment_status === 'PENDING').length,
    OVERDUE: payments.filter((p) => p.payment_status === 'OVERDUE').length,
    CANCELLED: payments.filter((p) => p.payment_status === 'CANCELLED').length,
  }

  return (
    <div className="space-y-6">
      {isDemo && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-xs text-amber-900">
          <p>
            <strong>Demo Account &bull; Sample Data:</strong> You are viewing realistic
            synthetic cards, payments, and reminders for demonstration purposes. These
            are not verified financial transactions.
          </p>
          <span className="rounded-full bg-amber-200/70 px-2.5 py-0.5 text-[11px] font-bold uppercase text-amber-900">
            Synthetic Data
          </span>
        </div>
      )}

      {/* Quick actions header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">
            Financial Overview
          </h2>
          <p className="text-sm text-slate-500">
            Real-time snapshot of your credit utilization, upcoming bills, and reminders.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/cards/new"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <Plus className="h-4 w-4" />
            Add Card
          </Link>
          <Link
            to="/payments/new"
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            Add Payment
          </Link>
        </div>
      </div>

      {/* 6 Summary KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          title="Total Credit Limit"
          value={formatCurrency(summary?.total_credit_limit)}
          subtitle={`${summary?.total_cards || 0} active card(s)`}
          icon={CardIcon}
          accent="navy"
        />
        <StatCard
          title="Total Outstanding"
          value={formatCurrency(summary?.total_outstanding)}
          subtitle="Across all active cards"
          icon={Wallet}
          accent="blue"
        />
        <StatCard
          title="Available Credit"
          value={formatCurrency(summary?.available_credit)}
          subtitle="Remaining spending buffer"
          icon={ShieldCheck}
          accent="teal"
        />
        <StatCard
          title="Credit Utilization"
          value={`${utilization.toFixed(1)}%`}
          subtitle={utilization <= 30 ? 'Healthy (under 30%)' : 'Consider lowering balance'}
          icon={Percent}
          accent={utilization > 70 ? 'rose' : utilization > 30 ? 'amber' : 'emerald'}
        />
        <StatCard
          title="Pending Payments"
          value={formatCurrency(summary?.pending_payments_amount)}
          subtitle={`${summary?.pending_payments_count || 0} scheduled bill(s)`}
          icon={Clock}
          accent="amber"
        />
        <StatCard
          title="Overdue Payments"
          value={formatCurrency(summary?.overdue_payments_amount)}
          subtitle={`${summary?.overdue_payments_count || 0} overdue bill(s)`}
          icon={AlertTriangle}
          accent="rose"
        />
      </section>

      {/* Charts Row */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <ChartCard
            title="Credit Utilization"
            subtitle="Used vs available credit across active cards"
            action={
              <Link to="/insights" className="text-xs font-semibold text-blue-600 hover:underline">
                View Insights
              </Link>
            }
          >
            <div className="flex flex-col items-center sm:flex-row sm:justify-around">
              <div className="h-52 w-52">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={utilizationChartData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={58}
                      outerRadius={82}
                      paddingAngle={2}
                    >
                      {utilizationChartData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(val) => formatCurrency(val)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-3 text-sm">
                <div>
                  <p className="text-xs text-slate-500">Utilization</p>
                  <p className="text-2xl font-bold text-slate-900">
                    {utilization.toFixed(1)}%
                  </p>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-600">
                  <span className="h-2.5 w-2.5 rounded-full bg-blue-600" />
                  Used: {formatCurrency(totalOutstanding)}
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-600">
                  <span className="h-2.5 w-2.5 rounded-full bg-teal-600" />
                  Available: {formatCurrency(availableCredit)}
                </div>
              </div>
            </div>
          </ChartCard>
        </div>

        <div className="lg:col-span-7">
          <ChartCard
            title="Monthly Payment History"
            subtitle="Paid vs pending & overdue payment amounts by month"
            action={
              <Link
                to="/payments/history"
                className="text-xs font-semibold text-blue-600 hover:underline"
              >
                Full History
              </Link>
            }
          >
            {monthlyData.length === 0 ? (
              <div className="flex h-52 items-center justify-center text-sm text-slate-500">
                Add payments to see monthly analytics.
              </div>
            ) : (
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlyData}>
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
            )}
          </ChartCard>
        </div>
      </section>

      {/* Bottom Grid: Upcoming Payments, Status Overview, Reminders & Recent Transactions */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Upcoming Payments */}
        <div className="lg:col-span-6">
          <ChartCard
            title="Upcoming & Overdue Payments"
            subtitle="Bills and EMIs requiring attention"
            action={
              <Link
                to="/payments"
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
              >
                Manage <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          >
            {upcomingPayments.length === 0 ? (
              <EmptyState
                icon={Clock}
                title="No pending bills"
                description="All your tracked bills and EMIs are clear."
              />
            ) : (
              <ul className="divide-y divide-slate-100">
                {upcomingPayments.map((p) => (
                  <li
                    key={p.id}
                    className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {p.payment_title}
                      </p>
                      <p className="text-xs text-slate-500">
                        Due {formatShortDate(p.due_date)} &middot;{' '}
                        {String(p.payment_type).replaceAll('_', ' ')}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold text-slate-900">
                        {formatCurrency(p.amount)}
                      </p>
                      <StatusBadge
                        status={
                          p.is_overdue && p.payment_status === 'PENDING'
                            ? 'OVERDUE'
                            : p.payment_status
                        }
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </ChartCard>
        </div>

        {/* Reminder Notifications & Status Overview */}
        <div className="space-y-6 lg:col-span-6">
          <ChartCard
            title="Payment Status Overview"
            subtitle="Distribution of your tracked payments"
          >
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {Object.entries(statusCounts).map(([key, count]) => (
                <div
                  key={key}
                  className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-center"
                >
                  <StatusBadge status={key} />
                  <p className="mt-2 text-xl font-bold text-slate-900">{count}</p>
                </div>
              ))}
            </div>
          </ChartCard>

          <ChartCard
            title="Reminder Notifications"
            subtitle={`${reminders.length} upcoming reminder(s) · ${inbox.unread_count} unread alert(s)`}
            action={
              <Link
                to="/reminders"
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
              >
                Open <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          >
            {inbox.items.length === 0 && reminders.length === 0 ? (
              <p className="text-sm text-slate-500">
                No reminder notifications yet. Smart reminders will appear here before due dates.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {(inbox.items.length > 0 ? inbox.items : reminders)
                  .slice(0, 3)
                  .map((item) => (
                    <li
                      key={item.id}
                      className="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0"
                    >
                      <Bell className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {item.title || item.reminder_title}
                        </p>
                        <p className="truncate text-xs text-slate-500">
                          {item.message || item.reminder_message}
                        </p>
                      </div>
                      <span className="shrink-0 text-[11px] text-slate-400">
                        {formatRelativeTime(item.created_at || item.reminder_date)}
                      </span>
                    </li>
                  ))}
              </ul>
            )}
          </ChartCard>
        </div>
      </section>

      {/* Recent Transactions & Active Cards Strip */}
      <ChartCard
        title="Recent Payments"
        subtitle={`Latest ${recentTransactions.length} tracked payment record(s) across ${cards.length} active card(s)`}
        action={
          <Link
            to="/payments/history"
            className="text-xs font-semibold text-blue-600 hover:underline"
          >
            See all
          </Link>
        }
      >
        {recentTransactions.length === 0 ? (
          <p className="text-sm text-slate-500">
            No transactions recorded yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="py-2.5 pr-4">Title</th>
                  <th className="py-2.5 pr-4">Type</th>
                  <th className="py-2.5 pr-4">Amount</th>
                  <th className="py-2.5 pr-4">Due Date</th>
                  <th className="py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentTransactions.map((tx) => (
                  <tr key={tx.id}>
                    <td className="py-3 pr-4 font-medium text-slate-900">
                      {tx.payment_title}
                    </td>
                    <td className="py-3 pr-4 text-xs text-slate-600">
                      {String(tx.payment_type).replaceAll('_', ' ')}
                    </td>
                    <td className="py-3 pr-4 font-semibold text-slate-900">
                      {formatCurrency(tx.amount)}
                    </td>
                    <td className="py-3 pr-4 text-slate-600">
                      {formatShortDate(tx.due_date)}
                    </td>
                    <td className="py-3">
                      <StatusBadge status={tx.payment_status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </ChartCard>
    </div>
  )
}

export default Dashboard
