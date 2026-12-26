import { CheckCircle2, XCircle } from 'lucide-react'
import { formatCurrency, formatShortDate } from '../../utils/format'
import StatusBadge from '../common/StatusBadge'

function PaymentTable({
  payments = [],
  showActions = true,
  onMarkPaid,
  onCancel,
  actionLoadingId = null,
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-5 py-3.5">Payment</th>
              <th className="px-5 py-3.5">Type</th>
              <th className="px-5 py-3.5">Amount</th>
              <th className="px-5 py-3.5">Due Date</th>
              <th className="px-5 py-3.5">Status</th>
              {showActions && <th className="px-5 py-3.5 text-right">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {payments.map((payment) => {
              const isOverdue =
                payment.payment_status === 'OVERDUE' ||
                (payment.is_overdue && payment.payment_status === 'PENDING')
              const canAct =
                payment.payment_status === 'PENDING' ||
                payment.payment_status === 'OVERDUE'
              const isBusy = actionLoadingId === payment.id

              return (
                <tr
                  key={payment.id}
                  className={`transition hover:bg-slate-50/80 ${
                    isOverdue ? 'bg-rose-50/30' : ''
                  }`}
                >
                  <td className="px-5 py-4">
                    <p className="font-semibold text-slate-900">
                      {payment.payment_title}
                    </p>
                    {payment.description && (
                      <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">
                        {payment.description}
                      </p>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-5 py-4 text-xs font-medium text-slate-600">
                    {String(payment.payment_type || '').replaceAll('_', ' ')}
                  </td>
                  <td className="whitespace-nowrap px-5 py-4 font-semibold text-slate-900">
                    {formatCurrency(payment.amount)}
                  </td>
                  <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                    {formatShortDate(payment.due_date)}
                  </td>
                  <td className="whitespace-nowrap px-5 py-4">
                    <StatusBadge
                      status={isOverdue ? 'OVERDUE' : payment.payment_status}
                    />
                  </td>
                  {showActions && (
                    <td className="whitespace-nowrap px-5 py-4 text-right">
                      {canAct ? (
                        <div className="inline-flex items-center gap-2">
                          {onMarkPaid && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => onMarkPaid(payment)}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-50"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Mark Paid
                            </button>
                          )}
                          {onCancel && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => onCancel(payment)}
                              className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Cancel
                            </button>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">
                          {payment.paid_at ? formatShortDate(payment.paid_at) : '—'}
                        </span>
                      )}
                    </td>
                  )}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default PaymentTable
