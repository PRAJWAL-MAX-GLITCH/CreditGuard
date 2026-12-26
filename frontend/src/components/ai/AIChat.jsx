import { useEffect, useRef } from 'react'
import { Bot, Loader2, Trash2 } from 'lucide-react'
import ErrorMessage from '../common/ErrorMessage'
import ChatInput from './ChatInput'
import ChatMessage from './ChatMessage'
import SuggestedQuestions from './SuggestedQuestions'

function AIChat({
  messages = [],
  loading = false,
  error = '',
  onSend,
  onClear,
  onRetry,
}) {
  const endRef = useRef(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading])

  return (
    <div className="flex h-[560px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 shadow-sm">
      {/* Chat header */}
      <div className="flex items-center justify-between border-b border-slate-200 bg-white px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-teal-400">
            <Bot className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              CreditGuard AI Assistant
            </h3>
            <p className="text-xs text-slate-500">
              Educational guidance grounded in your CreditGuard records
            </p>
          </div>
        </div>

        {messages.length > 0 && onClear && (
          <button
            type="button"
            onClick={onClear}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear Chat
          </button>
        )}
      </div>

      {/* Messages area */}
      <div className="flex-1 space-y-4 overflow-y-auto p-5">
        {messages.length === 0 ? (
          <div className="space-y-5 py-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <p className="text-sm font-semibold text-slate-900">
                Ask me anything about your credit cards, EMIs, or payment habits.
              </p>
              <p className="mt-1 text-xs text-slate-500">
                I analyze your tracked balances and payment history to provide educational
                insights — never share card numbers, CVVs, PINs, or OTPs.
              </p>
            </div>
            <SuggestedQuestions onSelect={onSend} disabled={loading} />
          </div>
        ) : (
          messages.map((msg, idx) => (
            <ChatMessage key={msg.id || idx} message={msg} />
          ))
        )}

        {loading && (
          <div className="flex items-center gap-2.5 text-xs font-medium text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
            Analyzing your financial metrics...
          </div>
        )}

        {error && <ErrorMessage message={error} onRetry={onRetry} />}

        <div ref={endRef} />
      </div>

      {messages.length > 0 && (
        <div className="border-t border-slate-200 bg-white/80 px-4 py-2.5">
          <SuggestedQuestions onSelect={onSend} disabled={loading} />
        </div>
      )}

      <ChatInput onSend={onSend} disabled={loading} />
    </div>
  )
}

export default AIChat
