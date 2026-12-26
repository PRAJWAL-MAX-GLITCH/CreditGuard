import apiClient from './api'

export async function sendChatMessage(message, conversationId = null) {
  const payload = { message }
  if (conversationId) {
    payload.conversation_id = conversationId
  }
  const { data } = await apiClient.post('/api/v1/ai/chat', payload)
  return data
}

export async function fetchConversations() {
  const { data } = await apiClient.get('/api/v1/ai/conversations')
  return data
}

export async function fetchConversationDetail(conversationId) {
  const { data } = await apiClient.get(`/api/v1/ai/conversations/${conversationId}`)
  return data
}

export async function deleteConversation(conversationId) {
  const { data } = await apiClient.delete(`/api/v1/ai/conversations/${conversationId}`)
  return data
}

export async function fetchAIInsights() {
  const { data } = await apiClient.get('/api/v1/ai/insights')
  return data
}
