import { Loader2 } from 'lucide-react'

function LoadingSpinner({ message = 'Loading data...' }) {
  return (
    <div
      role="status"
      className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white px-6 py-12 text-sm text-slate-500 shadow-sm"
    >
      <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
      <span>{message}</span>
    </div>
  )
}

export default LoadingSpinner
