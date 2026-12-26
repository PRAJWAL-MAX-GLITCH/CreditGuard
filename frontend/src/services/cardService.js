import apiClient from './api'

export async function fetchCards(includeInactive = false) {
  const { data } = await apiClient.get('/api/v1/cards/', {
    params: { include_inactive: includeInactive },
  })
  return data
}

export async function fetchCardById(cardId) {
  const { data } = await apiClient.get(`/api/v1/cards/${cardId}`)
  return data
}

export async function addCard(payload) {
  const { data } = await apiClient.post('/api/v1/cards/', payload)
  return data
}

export async function editCard(cardId, payload) {
  const { data } = await apiClient.put(`/api/v1/cards/${cardId}`, payload)
  return data
}

export async function deactivateCard(cardId) {
  const { data } = await apiClient.delete(`/api/v1/cards/${cardId}`)
  return data
}
