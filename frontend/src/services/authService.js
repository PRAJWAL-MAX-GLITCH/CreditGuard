import apiClient from './api'

export async function registerUser(payload) {
  const { data } = await apiClient.post('/api/v1/auth/register', payload)
  return data
}

export async function loginUser(payload) {
  const { data } = await apiClient.post('/api/v1/auth/login', payload)
  return data
}

export async function logoutUser() {
  const { data } = await apiClient.post('/api/v1/auth/logout')
  return data
}

export async function getCurrentUser() {
  const { data } = await apiClient.get('/api/v1/users/me')
  return data
}

export async function updateUserProfile(payload) {
  const { data } = await apiClient.put('/api/v1/users/me', payload)
  return data
}

export async function deactivateAccount() {
  const { data } = await apiClient.delete('/api/v1/users/me')
  return data
}
