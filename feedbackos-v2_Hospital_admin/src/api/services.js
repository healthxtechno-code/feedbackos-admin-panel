import api from './client'

// ─── Auth ───────────────────────────────────────────────────────────────────
export const authAPI = {
  login: (data) => api.post('/admin/login', data),
}

// ─── Dashboard ──────────────────────────────────────────────────────────────
export const dashboardAPI = {
  getKPIs: (range = 'lifetime') => api.get(`/admin/dashboard?range=${range}`),
  getHospitalInfo: () => api.get('/admin/hospital'),
}

// ─── Config (dynamic dropdowns) ─────────────────────────────────────────────
export const configAPI = {
  getAll: () => api.get('/admin/config'),
  updateConfig: (data) => api.put('/admin/config', data),
  addConfigItem: (type, name) => api.post('/admin/config/item', { type, name }),
  deleteConfigItem: (type, id) => api.delete(`/admin/config/item/${type}/${id}`),
}

// ─── Patients ────────────────────────────────────────────────────────────────
export const patientAPI = {
  create: (data) => api.post('/admin/patient/create', data),
  getAll: (params = {}) => api.get('/admin/patients', { params }),
  getById: (id) => api.get(`/admin/patient/${id}`),
}

// ─── Forms ───────────────────────────────────────────────────────────────────
export const formsAPI = {
  getAll: () => api.get('/admin/forms'),
  getById: (id) => api.get(`/admin/forms/${id}`),
  create: (data) => api.post('/admin/forms', data),
  update: (id, data) => api.put(`/admin/forms/${id}`, data),
  delete: (id) => api.delete(`/admin/forms/${id}`),
}

// ─── Activity Logs ───────────────────────────────────────────────────────────
export const logsAPI = {
  getAll: (params = {}) => api.get('/admin/logs', { params }),
}

// ─── Analytics ───────────────────────────────────────────────────────────────
export const analyticsAPI = {
  getOverview: (params = {}) => api.get('/admin/analytics', { params }),
  getFeedbackTable: (params = {}) => api.get('/admin/analytics/feedback', { params }),
}
