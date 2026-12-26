import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, Loader2, Receipt } from 'lucide-react'
import { createPayment, extractApiError, getCards } from '../services/api'

function AddPayment() {
  const navigate = useNavigate()
  const [cards, setCards] = useState([])
  const [formData, setFormData] = useState({
    credit_card_id: '',
    payment_title: '',
    amount: '',
    payment_type: 'CREDIT_CARD',
    due_date: '',
    description: '',
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    getCards()
      .then(setCards)
      .catch(() => {})
  }, [])

  const handleChange = (event) => {
    setFormData((prev) => ({ ...prev, [event.target.name]: event.target.value }))
    setError('')
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')

    const amount = Number(formData.amount)
    if (amount <= 0) {
      setError('Amount must be greater than zero.')
      return
    }

    setLoading(true)
    try {
      await createPayment({
        credit_card_id: formData.credit_card_id ? Number(formData.credit_card_id) : null,
        payment_title: formData.payment_title,
        amount: Number(amount.toFixed(2)),
        payment_type: formData.payment_type,
        due_date: formData.due_date,
        description: formData.description || null,
      })
      navigate('/payments', { replace: true })
    } catch (err) {
      setError(extractApiError(err, 'Failed to create payment record.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <Link
        to="/payments"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Payments
      </Link>

      <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
            <Receipt className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900">Add Payment</h2>
            <p className="text-sm text-slate-500">
              Record a credit card bill, EMI, or other due payment to track.
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="payment_title" className="block text-sm font-medium text-slate-700">
              Payment Title
            </label>
            <input
              id="payment_title"
              name="payment_title"
              type="text"
              required
              minLength={2}
              value={formData.payment_title}
              onChange={handleChange}
              placeholder="e.g., HDFC Statement Bill or Laptop EMI"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="payment_type" className="block text-sm font-medium text-slate-700">
                Payment Type
              </label>
              <select
                id="payment_type"
                name="payment_type"
                value={formData.payment_type}
                onChange={handleChange}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
              >
                <option value="CREDIT_CARD">Credit Card Bill</option>
                <option value="EMI">EMI</option>
                <option value="OTHER">Other</option>
              </select>
            </div>

            <div>
              <label htmlFor="credit_card_id" className="block text-sm font-medium text-slate-700">
                Linked Card (Optional)
              </label>
              <select
                id="credit_card_id"
                name="credit_card_id"
                value={formData.credit_card_id}
                onChange={handleChange}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
              >
                <option value="">None</option>
                {cards.map((card) => (
                  <option key={card.id} value={card.id}>
                    {card.card_name} ({card.bank_name})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="amount" className="block text-sm font-medium text-slate-700">
                Amount (INR)
              </label>
              <input
                id="amount"
                name="amount"
                type="number"
                step="0.01"
                min="0.01"
                required
                value={formData.amount}
                onChange={handleChange}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
              />
            </div>

            <div>
              <label htmlFor="due_date" className="block text-sm font-medium text-slate-700">
                Due Date
              </label>
              <input
                id="due_date"
                name="due_date"
                type="date"
                required
                value={formData.due_date}
                onChange={handleChange}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
              />
            </div>
          </div>

          <div>
            <label htmlFor="description" className="block text-sm font-medium text-slate-700">
              Description (Optional)
            </label>
            <textarea
              id="description"
              name="description"
              rows={3}
              maxLength={500}
              value={formData.description}
              onChange={handleChange}
              placeholder="Optional notes about this bill or EMI..."
              className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            Save Payment Record
          </button>
        </form>
      </div>
    </div>
  )
}

export default AddPayment
