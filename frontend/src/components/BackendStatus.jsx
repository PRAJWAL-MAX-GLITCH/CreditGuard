import { useCallback, useEffect, useState } from 'react'
import { CheckCircle2, Loader2, RefreshCw, XCircle } from 'lucide-react'
import { checkBackendHealth } from '../services/api'

/**
 * Calls FastAPI GET /health using Axios and displays live connection status
 * with proper loading, success, and error states.
 */
function BackendStatus() {
  const [status, setStatus] = useState('loading') // 'loading' | 'connected' | 'error'
  const [healthData, setHealthData] = useState(null)
  const [errorMessage, setErrorMessage] = useState('')

  const fetchHealth = useCallback(async () => {
    setStatus('loading')
    setErrorMessage('')

    try {
      const data = await checkBackendHealth()
      setHealthData(data)
      setStatus('connected')
    } catch (error) {
      setHealthData(null)
      setStatus('error')
      if (error.response) {
        setErrorMessage(
          `Backend responded with status ${error.response.status}.`
        )
      } else if (error.request) {
        setErrorMessage(
          'Unable to reach the FastAPI server. Make sure the backend is running.'
        )
      } else {
        setErrorMessage(error.message || 'An unexpected error occurred.')
      }
    }
  }, [])

  useEffect(() => {
    fetchHealth()
  }, [fetchHealth])

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Backend API Connection
          </h3>
          <p className="mt-0.5 text-sm text-slate-500">
            Live check against{' '}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-mono text-slate-700">
              GET /health
            </code>
          </p>
        </div>

        <button
          type="button"
          onClick={fetchHealth}
          disabled={status === 'loading'}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <RefreshCw
            className={`h-4 w-4 ${status === 'loading' ? 'animate-spin' : ''}`}
          />
          Retry
        </button>
      </div>

      <div className="mt-5">
        {status === 'loading' && (
          <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3.5 text-sm text-slate-600">
            <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
            <span>Checking connection to FastAPI backend...</span>
          </div>
        )}

        {status === 'connected' && healthData && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
            <div className="flex items-center gap-2.5 text-emerald-800">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
              <span className="text-sm font-semibold">
                Connected &mdash; Backend is healthy
              </span>
            </div>

            <dl className="mt-4 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
              <div className="rounded-lg bg-white/80 px-3 py-2">
                <dt className="text-xs font-medium text-slate-500">Service</dt>
                <dd className="font-semibold text-slate-900">
                  {healthData.service}
                </dd>
              </div>
              <div className="rounded-lg bg-white/80 px-3 py-2">
                <dt className="text-xs font-medium text-slate-500">Status</dt>
                <dd className="font-semibold uppercase text-emerald-700">
                  {healthData.status}
                </dd>
              </div>
              <div className="rounded-lg bg-white/80 px-3 py-2">
                <dt className="text-xs font-medium text-slate-500">Version</dt>
                <dd className="font-semibold text-slate-900">
                  {healthData.version}
                </dd>
              </div>
              <div className="rounded-lg bg-white/80 px-3 py-2">
                <dt className="text-xs font-medium text-slate-500">
                  Environment
                </dt>
                <dd className="font-semibold capitalize text-slate-900">
                  {healthData.environment}
                </dd>
              </div>
            </dl>
          </div>
        )}

        {status === 'error' && (
          <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3.5 text-sm text-rose-800">
            <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            <div>
              <p className="font-semibold">Disconnected</p>
              <p className="mt-0.5 text-rose-700">{errorMessage}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default BackendStatus
