import { Link } from 'react-router-dom'
import {
  Bell,
  Bot,
  CreditCard,
  Percent,
  ShieldCheck,
} from 'lucide-react'

const FEATURES = [
  {
    icon: Bell,
    title: 'Smart Payment Reminders',
    description: 'Never miss important EMI and credit card due dates.',
  },
  {
    icon: Percent,
    title: 'Credit Utilization Tracking',
    description: 'Understand your outstanding balances and available credit.',
  },
  {
    icon: Bot,
    title: 'AI-Powered Financial Insights',
    description: 'Get useful suggestions to develop healthier financial habits.',
  },
]

function AuthLayout({ children }) {
  return (
    <div className="min-h-screen bg-slate-50 lg:grid lg:grid-cols-2">
      {/* Left Hero Section (Deep Navy + Emerald/Teal) */}
      <section className="relative flex flex-col justify-between overflow-hidden bg-slate-900 px-6 py-8 text-white sm:px-10 lg:px-12 lg:py-10">
        {/* Subtle decorative shapes */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-teal-500/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-emerald-500/10 blur-3xl"
        />

        {/* Brand Lockup */}
        <div className="relative z-10">
          <Link to="/" className="inline-flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500 text-white shadow-sm">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-lg font-bold tracking-tight text-white">
                CreditGuard
              </p>
              <p className="text-xs font-medium text-teal-300">
                Smart Payment Protection
              </p>
            </div>
          </Link>
        </div>

        {/* Main Hero Copy & Features */}
        <div className="relative z-10 my-8 space-y-6 lg:my-6">
          <div>
            <h1 className="text-2xl font-bold leading-tight tracking-tight text-white sm:text-3xl xl:text-4xl">
              Take Control of Your Credit. Stay Ahead of Every Payment.
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
              Manage your credit cards, track upcoming payments, monitor utilization,
              and build healthier financial habits with one intelligent platform.
            </p>
          </div>

          <ul className="space-y-3.5">
            {FEATURES.map(({ icon: Icon, title, description }) => (
              <li key={title} className="flex items-start gap-3">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-emerald-400 ring-1 ring-slate-700">
                  <Icon className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">{title}</p>
                  <p className="text-xs text-slate-400">{description}</p>
                </div>
              </li>
            ))}
          </ul>

          {/* Compact Product Preview Card (Hidden on very small mobile screens to keep form accessible) */}
          <div className="hidden rounded-2xl border border-slate-800 bg-slate-800/60 p-4 backdrop-blur-sm sm:block">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <span>Platform Preview</span>
              <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-emerald-300">
                Live Protection
              </span>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-3">
              {/* Mini Utilization Preview */}
              <div className="rounded-xl border border-slate-700/80 bg-slate-900/80 p-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-400">Credit Utilization</span>
                  <CreditCard className="h-3.5 w-3.5 text-teal-400" />
                </div>
                <p className="mt-1.5 text-xl font-bold text-white">18.4%</p>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div className="h-full w-[18%] rounded-full bg-emerald-500" />
                </div>
                <p className="mt-1.5 text-[11px] text-emerald-400">
                  Healthy range (&lt;30%)
                </p>
              </div>

              {/* Mini Reminder Preview */}
              <div className="rounded-xl border border-slate-700/80 bg-slate-900/80 p-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-400">Next Reminder</span>
                  <Bell className="h-3.5 w-3.5 text-amber-400" />
                </div>
                <p className="mt-1.5 truncate text-sm font-semibold text-white">
                  Card Statement Bill
                </p>
                <div className="mt-2 flex items-center justify-between text-[11px]">
                  <span className="rounded-full bg-amber-500/15 px-2 py-0.5 font-medium text-amber-300">
                    Due in 3 days
                  </span>
                  <span className="font-semibold text-slate-300">Alert Ready</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer note */}
        <p className="relative z-10 hidden text-xs text-slate-400 lg:block">
          Non-custodial tracking &mdash; CreditGuard never stores card numbers, CVVs, or banking passwords.
        </p>
      </section>

      {/* Right Authentication Form Section */}
      <section className="flex items-center justify-center px-4 py-10 sm:px-8 lg:px-12">
        <div className="w-full max-w-[440px] rounded-2xl border border-slate-200/90 bg-white p-7 shadow-sm sm:p-9">
          {children}
        </div>
      </section>
    </div>
  )
}

export default AuthLayout
