import apiClient from './api'

export async function fetchReminders(params = {}) {
  const { data } = await apiClient.get('/api/v1/reminders/', { params })
  return data
}

export async function fetchUpcomingReminders() {
  const { data } = await apiClient.get('/api/v1/reminders/upcoming')
  return data
}

export async function fetchOverdueReminders() {
  const { data } = await apiClient.get('/api/v1/reminders/overdue')
  return data
}

export async function cancelScheduledReminder(reminderId) {
  const { data } = await apiClient.delete(`/api/v1/reminders/${reminderId}`)
  return data
}

export async function fetchInbox() {
  const { data } = await apiClient.get('/api/v1/notifications/')
  return data
}

export async function markInboxItemRead(notificationId) {
  const { data } = await apiClient.put(`/api/v1/notifications/${notificationId}/read`)
  return data
}

export async function markInboxAllRead() {
  const { data } = await apiClient.put('/api/v1/notifications/read-all')
  return data
}

export async function clearInbox() {
  const { data } = await apiClient.delete('/api/v1/notifications/clear')
  return data
}

export async function fetchPreferences() {
  const { data } = await apiClient.get('/api/v1/notifications/preferences')
  return data
}

export async function savePreferences(payload) {
  const { data } = await apiClient.put('/api/v1/notifications/preferences', payload)
  return data
}
