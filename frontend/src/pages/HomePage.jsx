import BackendStatus from '../components/BackendStatus'

/**
 * Phase 1 landing page verifying the foundation and API connectivity.
 */
function HomePage() {
  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
          Project Foundation
        </p>
        <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          CreditGuard &ndash; Smart Payment Protection
        </h2>
        <p className="mt-3 max-w-2xl text-base text-slate-600">
          Never miss a payment. Build healthier credit habits.
        </p>
        <p className="mt-4 max-w-2xl text-sm leading-6 text-slate-500">
          Phase 1 establishes the React + Vite frontend, FastAPI backend,
          environment configuration, and live API connectivity. Authentication,
          payment tracking, reminders, and analytics will be added in upcoming
          phases.
        </p>
      </section>

      <BackendStatus />
    </div>
  )
}

export default HomePage
