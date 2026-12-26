import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, Loader2, Trash2 } from 'lucide-react'
import { deleteCard, extractApiError, getCardById, updateCard } from '../services/api'

function CardDetails() {
  const { cardId } = useParams()
  const navigate = useNavigate()

  const [formData, setFormData] = useState(null)
  const [cardMeta, setCardMeta] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    async function load() {
      try {
        const data = await getCardById(cardId)
        if (!active) return
        setCardMeta(data)
        setFormData({
          card_name: data.card_name,
          bank_name: data.bank_name,
          credit_limit: data.credit_limit,
          current_outstanding: data.current_outstanding,
          billing_date: data.billing_date,
          due_date: data.due_date,
        })
      } catch (err) {
        if (active) setError(extractApiError(err, 'Unable to load card details.'))
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => {
      active = false
    }
  }, [cardId])

  const handleChange = (event) => {
    setFormData((prev) => ({ ...prev, [event.target.name]: event.target.value }))
    setError('')
    setMessage('')
  }

  const handleSave = async (event) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    setMessage('')
    try {
      const updated = await updateCard(cardId, {
        card_name: formData.card_name,
        bank_name: formData.bank_name,
        credit_limit: Number(formData.credit_limit),
        current_outstanding: Number(formData.current_outstanding),
        billing_date: Number(formData.billing_date),
        due_date: Number(formData.due_date),
      })
      setCardMeta(updated)
      setMessage('Credit card updated successfully.')
    } catch (err) {
      setError(extractApiError(err, 'Failed to update credit card.'))
    } finally {
      setSaving(false)
    }
  }

  const handleDeactivate = async () => {
    if (!window.confirm('Deactivate this credit card? Payment history will be preserved.')) {
      return
    }
    try {
      await deleteCard(cardId)
      navigate('/cards', { replace: true })
    } catch (err) {
      setError(extractApiError(err, 'Failed to deactivate card.'))
    }
  }

  if (loading) {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-600">
        <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
        Loading card details...
      </div>
    )
  }

  if (!formData) {
    return (
      <div className="space-y-4">
        <Link to="/cards" className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900">
          <ArrowLeft className="h-4 w-4" />
          Back to Cards
        </Link>
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error || 'Card not found.'}
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Link to="/cards" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" />
        Back to Cards
      </Link>

      <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900">{cardMeta.card_name}</h2>
            <p className="text-sm text-slate-500">
              {cardMeta.bank_name} &middot; Utilization: {Number(cardMeta.utilization_percentage).toFixed(2)}%
            </p>
          </div>
          <button
            type="button"
            onClick={handleDeactivate}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 px-3.5 py-2 text-sm font-medium text-rose-600 hover:bg-rose-50"
          >
            <Trash2 className="h-4 w-4" />
            Deactivate
          </button>
        </div>

        {message && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            {message}
          </div>
        )}
        {error && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSave} className="mt-6 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="card_name" className="block text-sm font-medium text-slate-700">Card Name</label>
              <input
                id="card_name"
                name="card_name"
                required
                value={formData.card_name}
                onChange={handleChange}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
              />
            </div>
            <div>
              <label htmlFor="bank_name" className="block text-sm font-medium text-slate-700">Bank Name</label>
              <input
                id="bank_name"
                name="bank_name"
                required
                value={formData.bank_name}
                onChange={handleChange}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="credit_limit" className="block text-sm font-medium text-slate-700">Credit Limit</label>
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
              <label htmlFor="current_outstanding" className="block text-sm font-medium text-slate-700">Current Outstanding</label>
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
              <label htmlFor="billing_date" className="block text-sm font-medium text-slate-700">Billing Date (1–31)</label>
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
              <label htmlFor="due_date" className="block text-sm font-medium text-slate-700">Due Date (1–31)</label>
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
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Save Changes
          </button>
        </form>
      </div>
    </div>
  )
}

export default CardDetails
