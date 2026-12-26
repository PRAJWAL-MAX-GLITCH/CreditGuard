import apiClient from './api'

export async function fetchDashboardSummary() {
  const { data } = await apiClient.get('/api/v1/dashboard/summary')
  return data
}

export async function fetchPayments(params = {}) {
  const { data } = await apiClient.get('/api/v1/payments/', { params })
  return data
}

export async function fetchPaymentHistory(params = {}) {
  const { data } = await apiClient.get('/api/v1/payments/history', { params })
  return data
}

export async function addPayment(payload) {
  const { data } = await apiClient.post('/api/v1/payments/', payload)
  return data
}

export async function removePayment(paymentId) {
  const { data } = await apiClient.delete(`/api/v1/payments/${paymentId}`)
  return data
}

export async function markPaymentAsPaid(paymentId) {
  const { data } = await apiClient.post(`/api/v1/payments/${paymentId}/mark-paid`)
  return data
}
