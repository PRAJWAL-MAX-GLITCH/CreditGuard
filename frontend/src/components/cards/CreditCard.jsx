import { Link } from 'react-router-dom'
import { CreditCard as CardIcon, Trash2 } from 'lucide-react'
import { formatCurrency } from '../../utils/format'

const CARD_THEMES = [
  'bg-slate-900 text-white border-slate-800',
  'bg-blue-700 text-white border-blue-600',
  'bg-teal-700 text-white border-teal-600',
]

function CreditCard({ card, index = 0, onDeactivate }) {
  const theme = CARD_THEMES[index % CARD_THEMES.length]
  const utilization = Number(card.utilization_percentage || 0)
  const meterColor =
    utilization > 70
      ? 'bg-rose-500'
      : utilization > 30
      ? 'bg-amber-500'
      : 'bg-emerald-500'

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md">
      {/* Realistic non-sensitive virtual card face */}
      <div className={`relative flex min-h-[168px] flex-col justify-between p-5 ${theme}`}>
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-widest opacity-80">
              {card.bank_name}
            </p>
            <h3 className="mt-1 text-lg font-bold tracking-tight">{card.card_name}</h3>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15">
            <CardIcon className="h-5 w-5" />
          </div>
        </div>

        <div className="mt-6 flex items-end justify-between gap-2">
          <div>
            <p className="text-[11px] uppercase tracking-wider opacity-75">
              Outstanding Balance
            </p>
            <p className="mt-0.5 text-xl font-bold tracking-tight">
              {formatCurrency(card.current_outstanding)}
            </p>
          </div>
          <div className="text-right text-[11px] opacity-85">
            <p className="font-mono tracking-widest">•••• •••• •••• {String(card.id).padStart(4, '0').slice(-4)}</p>
            <p className="mt-0.5">Bill {card.billing_date} · Due {card.due_date}</p>
          </div>
        </div>
      </div>

      {/* Metrics & actions */}
      <div className="flex flex-1 flex-col justify-between p-5">
        <div className="space-y-4">
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-xl bg-slate-50 px-3 py-2.5">
              <dt className="text-xs text-slate-500">Credit Limit</dt>
              <dd className="mt-0.5 font-semibold text-slate-900">
                {formatCurrency(card.credit_limit)}
              </dd>
            </div>
            <div className="rounded-xl bg-slate-50 px-3 py-2.5">
              <dt className="text-xs text-slate-500">Available Credit</dt>
              <dd className="mt-0.5 font-semibold text-emerald-700">
                {formatCurrency(card.available_credit)}
              </dd>
            </div>
          </dl>

          <div>
            <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
              <span>Credit Utilization</span>
              <span className={utilization > 70 ? 'text-rose-600' : 'text-slate-800'}>
                {utilization.toFixed(1)}%
              </span>
            </div>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full transition-all ${meterColor}`}
                style={{ width: `${Math.min(100, utilization)}%` }}
              />
            </div>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3.5">
          <Link
            to={`/cards/${card.id}`}
            className="text-sm font-semibold text-blue-600 transition hover:text-blue-700 hover:underline"
          >
            View &amp; Edit
          </Link>
          {onDeactivate && (
            <button
              type="button"
              onClick={() => onDeactivate(card)}
              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-rose-600 transition hover:bg-rose-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Deactivate
            </button>
          )}
        </div>
      </div>
    </article>
  )
}

export default CreditCard
