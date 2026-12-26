import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import {
  deactivateAccount,
  getCurrentUser,
  loginUser,
  logoutUser,
  registerUser,
  setAuthToken,
  updateUserProfile,
} from '../services/api'

const AuthContext = createContext(null)

/**
 * Provides authentication state and actions across CreditGuard.
 * Restores sessions across page refreshes via the backend HttpOnly cookie
 * without ever storing tokens in localStorage.
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(false)
  const [initializing, setInitializing] = useState(true)

  const clearSession = useCallback(() => {
    setAuthToken(null)
    setUser(null)
  }, [])

  // Restore session on page reload using HttpOnly cookie
  useEffect(() => {
    let active = true
    async function restoreSession() {
      try {
        const profile = await getCurrentUser()
        if (active) setUser(profile)
      } catch {
        if (active) setUser(null)
      } finally {
        if (active) setInitializing(false)
      }
    }
    restoreSession()
    return () => {
      active = false
    }
  }, [])

  const register = useCallback(async (formData) => {
    setLoading(true)
    try {
      return await registerUser(formData)
    } finally {
      setLoading(false)
    }
  }, [])

  const login = useCallback(async (credentials) => {
    setLoading(true)
    try {
      const tokenData = await loginUser(credentials)
      setAuthToken(tokenData.access_token)
      const profile = await getCurrentUser()
      setUser(profile)
      return profile
    } catch (error) {
      clearSession()
      throw error
    } finally {
      setLoading(false)
    }
  }, [clearSession])

  const logout = useCallback(async () => {
    try {
      await logoutUser()
    } catch {
      // Proceed clearing local state even if backend request fails
    }
    clearSession()
  }, [clearSession])

  const updateProfile = useCallback(async (payload) => {
    setLoading(true)
    try {
      const updated = await updateUserProfile(payload)
      setUser(updated)
      return updated
    } finally {
      setLoading(false)
    }
  }, [])

  const deactivate = useCallback(async () => {
    setLoading(true)
    try {
      const result = await deactivateAccount()
      await logoutUser().catch(() => {})
      clearSession()
      return result
    } finally {
      setLoading(false)
    }
  }, [clearSession])

  const value = useMemo(
    () => ({
      user,
      loading,
      initializing,
      isAuthenticated: Boolean(user),
      register,
      login,
      logout,
      updateProfile,
      deactivate,
    }),
    [user, loading, initializing, register, login, logout, updateProfile, deactivate]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used inside an AuthProvider.')
  }
  return context
}
