import { createContext, useContext, useState, useCallback } from 'react'
import api from '../api/client'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(() => {
    const token = sessionStorage.getItem('fos_token')
    const hospital = sessionStorage.getItem('fos_hospital')
    const admin = sessionStorage.getItem('fos_admin')
    if (token) {
      return { token, hospital_name: hospital, admin_name: admin }
    }
    return null
  })

  const login = useCallback(async (hospital_id, username, password) => {
    const res = await api.post('/admin/login', { hospital_id, username, password })
    const { token, hospital_name, admin_name } = res.data
    sessionStorage.setItem('fos_token', token)
    sessionStorage.setItem('fos_hospital', hospital_name)
    sessionStorage.setItem('fos_admin', admin_name)
    setAuth({ token, hospital_name, admin_name })
    return res.data
  }, [])

  const logout = useCallback(() => {
    sessionStorage.removeItem('fos_token')
    sessionStorage.removeItem('fos_hospital')
    sessionStorage.removeItem('fos_admin')
    setAuth(null)
  }, [])

  return (
    <AuthContext.Provider value={{ auth, login, logout, isAuthenticated: !!auth }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
