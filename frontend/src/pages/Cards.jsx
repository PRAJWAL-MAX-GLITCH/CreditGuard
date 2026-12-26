import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CreditCard as CardIcon, Plus } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import CreditCard from '../components/cards/CreditCard'
import ConfirmDialog from '../components/common/ConfirmDialog'
import EmptyState from '../components/common/EmptyState'
import ErrorMessage from '../components/common/ErrorMessage'
import LoadingSpinner from '../components/common/LoadingSpinner'
import ChartCard from '../components/dashboard/ChartCard'
import { extractApiError } from '../services/api'
import { deactivateCard, fetchCards } from '../services/cardService'
import { formatCurrency } from '../utils/format'

function Cards() {
  const [cards, setCards] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [targetCard, setTargetCard] = useState(null)
  const [deactivating, setDeactivating] = useState(false)

  const loadCards = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await fetchCards()
      setCards(data)
    } catch (err) {
      setError(extractApiError(err, 'Failed to load credit cards.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadCards()
  }, [loadCards])

  const confirmDeactivate = async () => {
    if (!targetCard) return
    setDeactivating(true)
    setMessage('')
    setError('')
    try {
      await deactivateCard(targetCard.id)
      setMessage(`"${targetCard.card_name}" has been deactivated.`)
      setTargetCard(null)
      await loadCards()
    } catch (err) {
      setError(extractApiError(err, 'Failed to deactivate card.'))
    } finally {
      setDeactivating(false)
    }
  }

  const chartData = cards.map((c) => ({
    name: c.card_name,
    outstanding: Number(c.current_outstanding || 0),
    available: Number(c.available_credit || 0),
  }))

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">My Cards</h2>
          <p className="text-sm text-slate-500">
            Manage credit limits, outstanding balances, and utilization safely without storing sensitive card numbers.
          </p>
        </div>
        <Link
          to="/cards/new"
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          Add New Card
        </Link>
      </div>

      {message && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {message}
        </div>
      )}
      {error && <ErrorMessage message={error} onRetry={loadCards} />}

      {loading ? (
        <LoadingSpinner message="Loading your credit cards..." />
      ) : cards.length === 0 ? (
        <EmptyState
          icon={CardIcon}
          title="No credit cards added yet"
          description="Add your first credit card metadata to track limits and utilization."
          action={
            <Link
              to="/cards/new"
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" />
              Add Credit Card
            </Link>
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
            {cards.map((card, index) => (
              <CreditCard
                key={card.id}
                card={card}
                index={index}
                onDeactivate={(c) => setTargetCard(c)}
              />
            ))}
          </div>

          <ChartCard
            title="Card Balance vs Available Credit"
            subtitle="Comparison across your active credit cards"
          >
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(val) => formatCurrency(val)} />
                  <Bar
                    dataKey="outstanding"
                    name="Outstanding"
                    fill="#2563eb"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="available"
                    name="Available"
                    fill="#0d9488"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>
        </>
      )}

      <ConfirmDialog
        open={Boolean(targetCard)}
        title="Deactivate Credit Card"
        message={`Deactivate "${targetCard?.card_name}" (${targetCard?.bank_name})? Existing payment history will be preserved.`}
        confirmLabel="Deactivate"
        loading={deactivating}
        onConfirm={confirmDeactivate}
        onCancel={() => setTargetCard(null)}
      />
    </div>
  )
}

export default Cards
