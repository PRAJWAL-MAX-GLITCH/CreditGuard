import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  Bot,
  Info,
  Percent,
  ShieldCheck,
  TrendingUp,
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
import InsightCard from '../components/ai/InsightCard'
import ErrorMessage from '../components/common/ErrorMessage'
import LoadingSpinner from '../components/common/LoadingSpinner'
import ChartCard from '../components/dashboard/ChartCard'
import StatCard from '../components/dashboard/StatCard'
import { fetchAIInsights } from '../services/aiService'
import { extractApiError } from '../services/api'
import { formatCurrency } from '../utils/format'

function CreditInsights() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadInsights = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const result = await fetchAIInsights()
      setData(result)
    } catch (err) {
      setError(extractApiError(err, 'Failed to load credit insights.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadInsights()
  }, [loadInsights])

  if (loading) return <LoadingSpinner message="Analyzing your credit insights..." />
  if (error) return <ErrorMessage message={error} onRetry={loadInsights} />

  const analysis = data.analysis
  const utilInfo = data.utilization_insight
  const recommendations = data.recommendations || []
  const utilization = Number(analysis.utilization_percentage || 0)

  const gaugeData = [
    {
      name: 'Used',
      value: Math.min(100, utilization),
      color: utilization > 50 ? '#e11d48' : utilization > 30 ? '#d97706' : '#0d9488',
    },
    { name: 'Remaining', value: Math.max(0, 100 - utilization), color: '#e2e8f0' },
  ]

  const monthlyTrends = (analysis.monthly_trends || []).map((m) => ({
    month: m.month,
    paid: Number(m.paid),
    pending: Number(m.pending),
    overdue: Number(m.overdue),
  }))

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">
            Credit Insights &amp; Analysis
          </h2>
          <p className="text-sm text-slate-500">
            Powered by your actual CreditGuard records and rule-based educational guidelines.
          </p>
        </div>

        <Link
          to="/ai-assistant"
          className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-slate-800"
        >
          <Bot className="h-4 w-4 text-teal-400" />
          Ask AI Assistant
        </Link>
      </div>

      {/* Clear Distinction Disclaimer */}
      <div className="flex items-start gap-3 rounded-2xl border border-blue-200 bg-blue-50/70 px-5 py-4 text-sm text-blue-900">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-blue-600" />
        <div className="space-y-1">
          <p>
            <strong>Transparency Notice:</strong> This page separates{' '}
            <strong>Actual Financial Records</strong> (your stored cards &amp; payments),{' '}
            <strong>Calculated Indicators</strong> (utilization &amp; consistency), and{' '}
            <strong>AI-Generated Educational Suggestions</strong>.
          </p>
          <p className="text-xs text-blue-800">
            These indicators are <strong>not</strong> official credit bureau scores (CIBIL,
            Experian, Equifax, or TransUnion) and do not guarantee credit-score outcomes.
          </p>
        </div>
      </div>

      {/* Calculated Indicators & Actual Records */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          title="Credit Utilization"
          value={`${utilization.toFixed(1)}%`}
          subtitle={utilInfo.category}
          icon={Percent}
          accent={utilization > 50 ? 'rose' : utilization >= 30 ? 'amber' : 'teal'}
        />
        <StatCard
          title="Available Credit"
          value={formatCurrency(analysis.available_credit)}
          subtitle="Calculated indicator"
          icon={ShieldCheck}
          accent="emerald"
        />
        <StatCard
          title="Outstanding"
          value={formatCurrency(analysis.total_outstanding)}
          subtitle={`Of ${formatCurrency(analysis.total_credit_limit)} limit`}
          icon={Wallet}
          accent="blue"
        />
        <StatCard
          title="Consistency"
          value={`${analysis.payment_consistency_pct}%`}
          subtitle={`${analysis.paid_payments_count} paid bill(s)`}
          icon={TrendingUp}
          accent="teal"
        />
        <StatCard
          title="Overdue Bills"
          value={String(analysis.overdue_payments_count)}
          subtitle={formatCurrency(analysis.overdue_payments_amount)}
          icon={AlertTriangle}
          accent={analysis.overdue_payments_count > 0 ? 'rose' : 'emerald'}
        />
      </section>

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <ChartCard
            title="Utilization Classification"
            subtitle={utilInfo.category}
          >
            <div className="flex flex-col items-center">
              <div className="h-48 w-48">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={gaugeData}
                      dataKey="value"
                      startAngle={180}
                      endAngle={0}
                      innerRadius={62}
                      outerRadius={84}
                    >
                      {gaugeData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(val) => `${Number(val).toFixed(1)}%`} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <p className="-mt-10 text-lg font-bold text-slate-900">
                {utilization.toFixed(2)}%
              </p>
              <p className="mt-2 text-center text-sm text-slate-600">
                {utilInfo.explanation}
              </p>
              <p className="mt-2 text-center text-xs text-slate-500">
                {utilInfo.guideline_note}
              </p>
            </div>
          </ChartCard>
        </div>

        <div className="lg:col-span-7">
          <ChartCard
            title="Monthly Payment Trends"
            subtitle="Paid, pending, and overdue payment totals from your records"
          >
            {monthlyTrends.length === 0 ? (
              <div className="flex h-56 items-center justify-center text-sm text-slate-500">
                Add payment records to visualize monthly trends.
              </div>
            ) : (
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlyTrends}>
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

      {/* Personalized Educational Recommendations */}
      <ChartCard
        title="Personalized Educational Recommendations"
        subtitle="Rule-based suggestions derived from your actual CreditGuard data"
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {recommendations.map((rec, idx) => (
            <InsightCard key={idx} insight={rec} />
          ))}
        </div>
      </ChartCard>
    </div>
  )
}

export default CreditInsights
