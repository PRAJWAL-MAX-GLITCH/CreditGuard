import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, CreditCard, Loader2 } from 'lucide-react'
import { createCard, extractApiError } from '../services/api'

function AddCard() {
  const navigate = useNavigate()
  const [formData, setFormData] = useState({
    card_name: '',
    bank_name: '',
    credit_limit: '',
    current_outstanding: '0',
    billing_date: '1',
    due_date: '20',
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleChange = (event) => {
    setFormData((prev) => ({ ...prev, [event.target.name]: event.target.value }))
    setError('')
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')

    const limit = Number(formData.credit_limit)
    const outstanding = Number(formData.current_outstanding || 0)
    if (limit <= 0) {
      setError('Credit limit must be greater than zero.')
      return
    }
    if (outstanding < 0 || outstanding > limit) {
      setError('Outstanding balance must be between 0 and the credit limit.')
      return
    }

    setLoading(true)
    try {
      await createCard({
        card_name: formData.card_name,
        bank_name: formData.bank_name,
        credit_limit: Number(limit.toFixed(2)),
        current_outstanding: Number(outstanding.toFixed(2)),
        billing_date: Number(formData.billing_date),
        due_date: Number(formData.due_date),
      })
      navigate('/cards', { replace: true })
    } catch (err) {
      setError(extractApiError(err, 'Failed to add credit card.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <Link
        to="/cards"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Cards
      </Link>

      <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
            <CreditCard className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900">Add Credit Card</h2>
            <p className="text-sm text-slate-500">
              Never enter full card numbers, CVV, PIN, or banking passwords.
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="card_name" className="block text-sm font-medium text-slate-700">
                Card Name
              </label>
              <input
                id="card_name"
                name="card_name"
                type="text"
                required
                minLength={2}
                value={formData.card_name}
                onChange={handleChange}
                placeholder="e.g., Millennia Card"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
              />
            </div>

            <div>
              <label htmlFor="bank_name" className="block text-sm font-medium text-slate-700">
                Bank Name
              </label>
              <input
                id="bank_name"
                name="bank_name"
                type="text"
                required
                minLength={2}
                value={formData.bank_name}
                onChange={handleChange}
                placeholder="e.g., HDFC Bank"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="credit_limit" className="block text-sm font-medium text-slate-700">
                Credit Limit (INR)
              </label>
              <input
                id="credit_limit"
                name="credit_limit"
                type="number"
                step="0.01"
                min="0.01"
                required
                value={formData.credit_limit}
                onChange={handleChange}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
              />
            </div>

            <div>
              <label htmlFor="current_outstanding" className="block text-sm font-medium text-slate-700">
                Current Outstanding (INR)
              </label>
              <input
                id="current_outstanding"
                name="current_outstanding"
                type="number"
                step="0.01"
                min="0"
                required
                value={formData.current_outstanding}
                onChange={handleChange}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="billing_date" className="block text-sm font-medium text-slate-700">
                Billing Date (Day 1–31)
              </label>
              <input
                id="billing_date"
                name="billing_date"
                type="number"
                min="1"
                max="31"
                required
                value={formData.billing_date}
                onChange={handleChange}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
              />
            </div>

            <div>
              <label htmlFor="due_date" className="block text-sm font-medium text-slate-700">
                Due Date (Day 1–31)
              </label>
              <input
                id="due_date"
                name="due_date"
                type="number"
                min="1"
                max="31"
                required
                value={formData.due_date}
                onChange={handleChange}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            Save Credit Card
          </button>
        </form>
      </div>
    </div>
  )
}

export default AddCard
