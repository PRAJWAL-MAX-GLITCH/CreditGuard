import { AlertTriangle, CheckCircle2, Info, Sparkles } from 'lucide-react'

const PRIORITY_STYLES = {
  high: {
    border: 'border-rose-200 bg-rose-50/60',
    badge: 'bg-rose-100 text-rose-700',
    icon: AlertTriangle,
    iconColor: 'text-rose-600',
  },
  medium: {
    border: 'border-amber-200 bg-amber-50/60',
    badge: 'bg-amber-100 text-amber-800',
    icon: Sparkles,
    iconColor: 'text-amber-600',
  },
  positive: {
    border: 'border-emerald-200 bg-emerald-50/60',
    badge: 'bg-emerald-100 text-emerald-700',
    icon: CheckCircle2,
    iconColor: 'text-emerald-600',
  },
  info: {
    border: 'border-blue-200 bg-blue-50/60',
    badge: 'bg-blue-100 text-blue-700',
    icon: Info,
    iconColor: 'text-blue-600',
  },
}

function InsightCard({ insight }) {
  const style = PRIORITY_STYLES[insight.priority] || PRIORITY_STYLES.info
  const Icon = style.icon

  return (
    <article className={`rounded-2xl border p-4 ${style.border}`}>
      <div className="flex items-start gap-3">
        <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${style.iconColor}`} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-slate-900">{insight.title}</h4>
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase ${style.badge}`}>
              {insight.category}
            </span>
          </div>
          <p className="mt-1 text-xs font-medium text-slate-600">{insight.reasoning}</p>
          <p className="mt-1.5 text-sm text-slate-800">{insight.suggestion}</p>
        </div>
      </div>
    </article>
  )
}

export default InsightCard
