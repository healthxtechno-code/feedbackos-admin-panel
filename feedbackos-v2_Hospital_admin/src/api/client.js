import axios from 'axios'

// Base URL — set via environment variable for Netlify
const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://script.google.com/macros/s/YOUR_SCRIPT_ID/exec'

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
})

/**
 * Google Apps Script Web Apps don't support URL path routing natively.
 * We convert /admin/dashboard → ?path=/admin/dashboard
 * Authorization is passed both as header and query param (GAS may strip headers).
 */
api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem('fos_token')

  // Move path to query param for GAS routing
  const urlPath = config.url || ''
  if (urlPath && urlPath !== '/') {
    config.params = { ...config.params, path: urlPath }
    config.url = ''
  }

  if (token) {
    config.headers['Authorization'] = `Bearer ${token}`
    if (config.method === 'get') {
      config.params = { ...config.params, authorization: `Bearer ${token}` }
    }
    if (['post', 'put'].includes(config.method) && config.data) {
      const body = typeof config.data === 'string' ? JSON.parse(config.data) : (config.data || {})
      config.data = JSON.stringify({ ...body, token })
    }
  }

  return config
}, (error) => Promise.reject(error))

api.interceptors.response.use(
  (response) => {
    if (response.data?.success === false && response.data?.message === 'Unauthorized') {
      sessionStorage.clear()
      window.location.href = '/login'
    }
    return response
  },
  (error) => {
    if (error.response?.status === 401) {
      sessionStorage.clear()
      window.location.href = '/login'
    }
    return Promise.reject(error)
  }
)

export default api
