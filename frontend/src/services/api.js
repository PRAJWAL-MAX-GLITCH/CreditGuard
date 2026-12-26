import axios from 'axios'

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000'

/**
 * In-memory access token storage for local MVP development.
 * Avoids persisting bearer tokens in localStorage (XSS exposure).
 * Production note: prefer HttpOnly, Secure, SameSite cookies with CSRF protection.
 */
let inMemoryAccessToken = null

export function setAuthToken(token) {
  inMemoryAccessToken = token || null
}

export function getAuthToken() {
  return inMemoryAccessToken
}

/**
 * Reusable Axios client configured for the CreditGuard FastAPI backend.
 */
const apiClient = axios.create({
  baseURL: apiBaseUrl,
  timeout: 10000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
})

apiClient.interceptors.request.use((config) => {
  if (inMemoryAccessToken) {
    config.headers.Authorization = `Bearer ${inMemoryAccessToken}`
  }
  return config
})

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401) {
      inMemoryAccessToken = null
    }
    return Promise.reject(error)
  }
)

/**
 * Extract a user-friendly error message from FastAPI/Pydantic error responses.
 */
export function extractApiError(error, fallback = 'Something went wrong. Please try again.') {
  const detail = error?.response?.data?.detail
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail) && detail.length > 0) {
    return detail.map((item) => item.msg).join(' ')
  }
  if (error?.request) {
    return 'Unable to reach the server. Please verify the backend is running.'
  }
  return error?.message || fallback
}

// Health check
export async function checkBackendHealth() {
  const response = await apiClient.get('/health')
  return response.data
}

// Authentication endpoints
export async function registerUser(payload) {
  const response = await apiClient.post('/api/v1/auth/register', payload)
  return response.data
}

export async function loginUser(payload) {
  const response = await apiClient.post('/api/v1/auth/login', payload)
  return response.data
}

export async function logoutUser() {
  const response = await apiClient.post('/api/v1/auth/logout')
  return response.data
}

// Protected user profile endpoints
export async function getCurrentUser() {
  const response = await apiClient.get('/api/v1/users/me')
  return response.data
}

export async function updateUserProfile(payload) {
  const response = await apiClient.put('/api/v1/users/me', payload)
  return response.data
}

export async function deactivateAccount() {
  const response = await apiClient.delete('/api/v1/users/me')
  return response.data
}

// Credit Card endpoints
export async function getCards() {
  const response = await apiClient.get('/api/v1/cards/')
  return response.data
}

export async function getCardById(cardId) {
  const response = await apiClient.get(`/api/v1/cards/${cardId}`)
  return response.data
}

export async function createCard(payload) {
  const response = await apiClient.post('/api/v1/cards/', payload)
  return response.data
}

export async function updateCard(cardId, payload) {
  const response = await apiClient.put(`/api/v1/cards/${cardId}`, payload)
  return response.data
}

export async function deleteCard(cardId) {
  const response = await apiClient.delete(`/api/v1/cards/${cardId}`)
  return response.data
}

// Payment endpoints
export async function getPayments(params = {}) {
  const response = await apiClient.get('/api/v1/payments/', { params })
  return response.data
}

export async function createPayment(payload) {
  const response = await apiClient.post('/api/v1/payments/', payload)
  return response.data
}

export async function cancelPayment(paymentId) {
  const response = await apiClient.delete(`/api/v1/payments/${paymentId}`)
  return response.data
}

export async function markPaymentPaid(paymentId) {
  const response = await apiClient.post(`/api/v1/payments/${paymentId}/mark-paid`)
  return response.data
}

export async function getPaymentHistory(params = {}) {
  const response = await apiClient.get('/api/v1/payments/history', { params })
  return response.data
}

// Dashboard summary endpoint
export async function getDashboardSummary() {
  const response = await apiClient.get('/api/v1/dashboard/summary')
  return response.data
}

// Reminder endpoints
export async function getReminders(params = {}) {
  const response = await apiClient.get('/api/v1/reminders/', { params })
  return response.data
}

export async function getUpcomingReminders() {
  const response = await apiClient.get('/api/v1/reminders/upcoming')
  return response.data
}

export async function getOverdueReminders() {
  const response = await apiClient.get('/api/v1/reminders/overdue')
  return response.data
}

export async function createReminder(payload) {
  const response = await apiClient.post('/api/v1/reminders/', payload)
  return response.data
}

export async function cancelReminder(reminderId) {
  const response = await apiClient.delete(`/api/v1/reminders/${reminderId}`)
  return response.data
}

// Notification & Preference endpoints
export async function getNotificationInbox() {
  const response = await apiClient.get('/api/v1/notifications/')
  return response.data
}

export async function markNotificationRead(notificationId) {
  const response = await apiClient.put(`/api/v1/notifications/${notificationId}/read`)
  return response.data
}

export async function markAllNotificationsRead() {
  const response = await apiClient.put('/api/v1/notifications/read-all')
  return response.data
}

export async function clearNotifications() {
  const response = await apiClient.delete('/api/v1/notifications/clear')
  return response.data
}

export async function getNotificationPreferences() {
  const response = await apiClient.get('/api/v1/notifications/preferences')
  return response.data
}

export async function updateNotificationPreferences(payload) {
  const response = await apiClient.put('/api/v1/notifications/preferences', payload)
  return response.data
}

export default apiClient
