import { useCallback, useEffect, useState } from 'react'
import { MessageSquare, Plus, Trash2 } from 'lucide-react'
import AIChat from '../components/ai/AIChat'
import InsightCard from '../components/ai/InsightCard'
import ConfirmDialog from '../components/common/ConfirmDialog'
import {
  deleteConversation,
  fetchConversationDetail,
  fetchConversations,
  sendChatMessage,
} from '../services/aiService'
import { extractApiError } from '../services/api'
import { formatRelativeTime } from '../utils/format'

function AIAssistant() {
  const [conversations, setConversations] = useState([])
  const [activeConversationId, setActiveConversationId] = useState(null)
  const [messages, setMessages] = useState([])
  const [insights, setInsights] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [lastPrompt, setLastPrompt] = useState('')
  const [deleteTarget, setDeleteTarget] = useState(null)

  const loadConversations = useCallback(async () => {
    try {
      const list = await fetchConversations()
      setConversations(list)
    } catch {
      // Ignore silent sidebar refresh error
    }
  }, [])

  useEffect(() => {
    loadConversations()
  }, [loadConversations])

  const selectConversation = async (convId) => {
    setError('')
    try {
      const detail = await fetchConversationDetail(convId)
      setActiveConversationId(detail.id)
      setMessages(detail.messages || [])
    } catch (err) {
      setError(extractApiError(err, 'Unable to load conversation.'))
    }
  }

  const startNewChat = () => {
    setActiveConversationId(null)
    setMessages([])
    setInsights([])
    setError('')
  }

  const handleSend = async (text) => {
    setLastPrompt(text)
    setError('')
    setLoading(true)

    const optimisticUser = { id: `tmp-${Date.now()}`, role: 'user', content: text }
    setMessages((prev) => [...prev, optimisticUser])

    try {
      const result = await sendChatMessage(text, activeConversationId)
      setActiveConversationId(result.conversation_id)
      setInsights(result.relevant_insights || [])
      setMessages((prev) => [
        ...prev,
        { id: `ai-${Date.now()}`, role: 'assistant', content: result.answer },
      ])
      await loadConversations()
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== optimisticUser.id))
      setError(extractApiError(err, 'AI Assistant could not respond right now.'))
    } finally {
      setLoading(false)
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    try {
      await deleteConversation(deleteTarget.id)
      if (activeConversationId === deleteTarget.id) {
        startNewChat()
      }
      setDeleteTarget(null)
      await loadConversations()
    } catch (err) {
      setError(extractApiError(err, 'Failed to delete conversation.'))
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">
            AI Financial Assistant
          </h2>
          <p className="text-sm text-slate-500">
            Ask questions about utilization, upcoming bills, EMIs, and healthier credit habits.
          </p>
        </div>

        <button
          type="button"
          onClick={startNewChat}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          New Chat
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Conversation History */}
        <aside className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:col-span-4">
          <h3 className="text-sm font-bold text-slate-900">Chat History</h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Your saved CreditGuard conversations
          </p>

          {conversations.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">
              No saved conversations yet. Start chatting to save history.
            </p>
          ) : (
            <ul className="mt-3 space-y-1.5">
              {conversations.map((conv) => {
                const isActive = conv.id === activeConversationId
                return (
                  <li
                    key={conv.id}
                    className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm transition ${
                      isActive ? 'bg-blue-50 text-blue-700' : 'hover:bg-slate-50'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => selectConversation(conv.id)}
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                    >
                      <MessageSquare className="h-4 w-4 shrink-0" />
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{conv.title}</p>
                        <p className="text-[11px] text-slate-400">
                          {formatRelativeTime(conv.updated_at)}
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(conv)}
                      aria-label="Delete conversation"
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </aside>

        {/* Chat Panel + Relevant Insights */}
        <div className="space-y-5 lg:col-span-8">
          <AIChat
            messages={messages}
            loading={loading}
            error={error}
            onSend={handleSend}
            onClear={
              activeConversationId
                ? () => setDeleteTarget({ id: activeConversationId, title: 'this conversation' })
                : startNewChat
            }
            onRetry={lastPrompt ? () => handleSend(lastPrompt) : undefined}
          />

          {insights.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-slate-900">
                Relevant Educational Insights
              </h3>
              <div className="grid grid-cols-1 gap-3">
                {insights.map((item, idx) => (
                  <InsightCard key={idx} insight={item} />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Conversation"
        message={`Delete "${deleteTarget?.title}" permanently?`}
        confirmLabel="Delete"
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}

export default AIAssistant
