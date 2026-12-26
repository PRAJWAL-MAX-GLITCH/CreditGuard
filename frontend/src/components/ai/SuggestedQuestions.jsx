import { Sparkles } from 'lucide-react'

const QUESTIONS = [
  'How can I reduce my credit utilization?',
  'What payments are due this month?',
  'Why is my credit utilization high?',
  'How can I avoid missing EMI payments?',
  'Explain my payment history.',
  'How can I develop healthier credit habits?',
]

function SuggestedQuestions({ onSelect, disabled = false }) {
  return (
    <div className="space-y-2">
      <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
        <Sparkles className="h-3.5 w-3.5 text-teal-600" />
        Suggested Questions
      </p>
      <div className="flex flex-wrap gap-2">
        {QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            disabled={disabled}
            onClick={() => onSelect(q)}
            className="rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 disabled:opacity-50"
          >
            {q}
          </button>
        ))}
      </div>
    </div>
  )
}

export default SuggestedQuestions
