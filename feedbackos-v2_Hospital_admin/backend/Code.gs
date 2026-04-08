/**
 * FeedbackOS V2 - Google Apps Script Backend
 * Deploy as Web App: Execute as Me, Anyone can access
 *
 * SHEET STRUCTURE:
 * - Config (script properties for JWT secret)
 * - Hospitals sheet: hospital_id, name, address, phone, email, admin_name, logo, admin_username, admin_password_hash
 * - Patients sheet: id, hospital_id, patient_name, uhid, doctor, mobile, email, admission_date, discharge_date, category_id, department_id, location_id, visit_type_id, form_id, feedback_link, feedback_status, created_at
 * - Forms sheet: id, hospital_id, name, visit_type_id, sections_json, created_at
 * - Logs sheet: id, hospital_id, event, category, level, actor, details, timestamp
 * - Feedback sheet: id, patient_id, hospital_id, rating, doctor_rating, nursing_rating, cleanliness, responses_json, submitted_at, google_review_reached
 * - Config_Items sheet: id, hospital_id, type, name, extra_json
 */

const SPREADSHEET_ID = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID') || 'YOUR_SPREADSHEET_ID'
const JWT_SECRET = PropertiesService.getScriptProperties().getProperty('JWT_SECRET') || 'change-me-in-script-properties'
const FRONTEND_URL = PropertiesService.getScriptProperties().getProperty('FRONTEND_URL') || 'https://your-netlify-url.netlify.app'

// ─── CORS Headers ─────────────────────────────────────────────────────────────
function corsHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Content-Type': 'application/json',
  }
}

function jsonResponse(data, code = 200) {
  return ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON)
}

function errorResponse(message, code = 400) {
  return jsonResponse({ success: false, message }, code)
}

// ─── JWT (simple HMAC-SHA256 via Utilities) ───────────────────────────────────
function signJWT(payload) {
  const header = Utilities.base64EncodeWebSafe(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const body = Utilities.base64EncodeWebSafe(JSON.stringify(payload))
  const sig = Utilities.base64EncodeWebSafe(
    Utilities.computeHmacSha256Signature(`${header}.${body}`, JWT_SECRET)
  )
  return `${header}.${body}.${sig}`
}

function verifyJWT(token) {
  try {
    const parts = token.split('.')
    if (parts.length !== 3) return null
    const expectedSig = Utilities.base64EncodeWebSafe(
      Utilities.computeHmacSha256Signature(`${parts[0]}.${parts[1]}`, JWT_SECRET)
    )
    if (expectedSig !== parts[2]) return null
    const payload = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(parts[1])).getDataAsString())
    if (payload.exp && Date.now() > payload.exp) return null
    return payload
  } catch { return null }
}

function extractToken(e) {
  const auth = e.parameter?.authorization || (e.postData?.contents ? JSON.parse(e.postData.contents || '{}').authorization : null)
  if (auth && auth.startsWith('Bearer ')) return auth.slice(7)
  return null
}

// ─── Sheet helpers ─────────────────────────────────────────────────────────────
function getSheet(name) {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID)
  return ss.getSheetByName(name) || ss.insertSheet(name)
}

function sheetToObjects(sheet) {
  const [headers, ...rows] = sheet.getDataRange().getValues()
  return rows.map(row => {
    const obj = {}
    headers.forEach((h, i) => { obj[h] = row[i] })
    return obj
  })
}

function appendRow(sheet, headers, obj) {
  const row = headers.map(h => obj[h] ?? '')
  sheet.appendRow(row)
}

function uid() {
  return Utilities.getUuid()
}

function nowISO() {
  return new Date().toISOString()
}

// ─── Logging helper ───────────────────────────────────────────────────────────
function writeLog(hospital_id, event, category, level, actor, details) {
  const sheet = getSheet('Logs')
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(['id', 'hospital_id', 'event', 'category', 'level', 'actor', 'details', 'timestamp'])
  }
  sheet.appendRow([uid(), hospital_id, event, category, level, actor, details || '', nowISO()])
}

// ─── Route dispatcher ─────────────────────────────────────────────────────────
function doGet(e) {
  const path = e.parameter.path || ''
  const token = extractToken(e)
  let payload = null
  if (token) payload = verifyJWT(token)

  try {
    if (path === '/admin/dashboard') return handleDashboard(e, payload)
    if (path === '/admin/hospital') return handleHospitalInfo(e, payload)
    if (path === '/admin/config') return handleGetConfig(e, payload)
    if (path === '/admin/patients') return handleGetPatients(e, payload)
    if (path === '/admin/forms') return handleGetForms(e, payload)
    if (path.startsWith('/admin/forms/')) return handleGetFormById(e, payload, path.split('/').pop())
    if (path === '/admin/logs') return handleGetLogs(e, payload)
    if (path === '/admin/analytics') return handleGetAnalytics(e, payload)
    if (path === '/admin/analytics/feedback') return handleGetFeedbackTable(e, payload)
    return errorResponse('Not found', 404)
  } catch (err) {
    return errorResponse(err.message, 500)
  }
}

function doPost(e) {
  const path = e.parameter.path || ''
  const body = JSON.parse(e.postData?.contents || '{}')
  const token = body.token || (e.parameter.authorization || '').replace('Bearer ', '')
  let payload = null
  if (token) payload = verifyJWT(token)

  try {
    if (path === '/admin/login') return handleLogin(body)
    if (path === '/admin/patient/create') return handleCreatePatient(body, payload)
    if (path === '/admin/forms') return handleCreateForm(body, payload)
    if (path === '/admin/config/item') return handleAddConfigItem(body, payload)
    return errorResponse('Not found', 404)
  } catch (err) {
    return errorResponse(err.message, 500)
  }
}

function doPut(e) {
  const path = e.parameter.path || ''
  const body = JSON.parse(e.postData?.contents || '{}')
  const token = body.token || ''
  let payload = verifyJWT(token)

  try {
    if (path.startsWith('/admin/forms/')) return handleUpdateForm(body, payload, path.split('/').pop())
    if (path === '/admin/config') return handleUpdateConfig(body, payload)
    return errorResponse('Not found', 404)
  } catch (err) {
    return errorResponse(err.message, 500)
  }
}

function doDelete(e) {
  const path = e.parameter.path || ''
  const token = e.parameter.authorization?.replace('Bearer ', '') || ''
  const payload = verifyJWT(token)

  try {
    if (path.startsWith('/admin/forms/')) return handleDeleteForm(payload, path.split('/').pop())
    if (path.startsWith('/admin/config/item/')) {
      const parts = path.split('/')
      return handleDeleteConfigItem(payload, parts[4], parts[5])
    }
    return errorResponse('Not found', 404)
  } catch (err) {
    return errorResponse(err.message, 500)
  }
}

// ─── Auth ─────────────────────────────────────────────────────────────────────
function handleLogin(body) {
  const { hospital_id, username, password } = body
  if (!hospital_id || !username || !password) return errorResponse('Missing credentials')

  const sheet = getSheet('Hospitals')
  const rows = sheetToObjects(sheet)
  const hosp = rows.find(r => r.hospital_id === hospital_id && r.admin_username === username)
  if (!hosp) return errorResponse('Invalid hospital ID or username', 401)

  // Password: stored as SHA-256 hash or plain (set up in sheet)
  const hash = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, password))
  if (hosp.admin_password_hash !== hash && hosp.admin_password_hash !== password) {
    writeLog(hospital_id, 'Login Failed', 'auth', 'failed', username, 'Invalid password')
    return errorResponse('Invalid credentials', 401)
  }

  const token = signJWT({
    hospital_id,
    admin_name: hosp.admin_name,
    hospital_name: hosp.name,
    exp: Date.now() + 8 * 60 * 60 * 1000, // 8 hours
  })

  writeLog(hospital_id, 'Login Success', 'auth', 'success', username, '')
  return jsonResponse({ token, hospital_name: hosp.name, admin_name: hosp.admin_name })
}

// ─── Dashboard ────────────────────────────────────────────────────────────────
function handleDashboard(e, payload) {
  if (!payload) return errorResponse('Unauthorized', 401)
  const { hospital_id } = payload
  const range = e.parameter.range || 'lifetime'
  const cutoff = rangeToCutoff(range)

  const patients = sheetToObjects(getSheet('Patients')).filter(r => r.hospital_id === hospital_id && inRange(r.created_at, cutoff))
  const feedback = sheetToObjects(getSheet('Feedback')).filter(r => r.hospital_id === hospital_id && inRange(r.submitted_at, cutoff))
  const googleReview = feedback.filter(r => r.google_review_reached === true || r.google_review_reached === 'TRUE')

  return jsonResponse({
    total_patients: patients.length,
    feedback_submitted: feedback.length,
    feedback_not_submitted: patients.length - feedback.length,
    google_review_reached: googleReview.length,
  })
}

// ─── Hospital Info ────────────────────────────────────────────────────────────
function handleHospitalInfo(e, payload) {
  if (!payload) return errorResponse('Unauthorized', 401)
  const rows = sheetToObjects(getSheet('Hospitals'))
  const hosp = rows.find(r => r.hospital_id === payload.hospital_id)
  if (!hosp) return errorResponse('Hospital not found', 404)
  return jsonResponse({
    hospital_id: hosp.hospital_id,
    name: hosp.name,
    address: hosp.address,
    phone: hosp.phone,
    email: hosp.email,
    admin_name: hosp.admin_name,
    logo: hosp.logo || null,
  })
}

// ─── Config ───────────────────────────────────────────────────────────────────
function handleGetConfig(e, payload) {
  if (!payload) return errorResponse('Unauthorized', 401)
  const { hospital_id } = payload
  const items = sheetToObjects(getSheet('Config_Items')).filter(r => r.hospital_id === hospital_id)

  const grouped = { categories: [], departments: [], locations: [], visit_types: [] }
  items.forEach(item => {
    if (grouped[item.type]) grouped[item.type].push({ id: item.id, name: item.name, ...(item.extra_json ? JSON.parse(item.extra_json) : {}) })
  })
  return jsonResponse(grouped)
}

function handleAddConfigItem(body, payload) {
  if (!payload) return errorResponse('Unauthorized', 401)
  const { type, name } = body
  if (!type || !name) return errorResponse('type and name required')

  const sheet = getSheet('Config_Items')
  if (sheet.getLastRow() === 0) sheet.appendRow(['id', 'hospital_id', 'type', 'name', 'extra_json'])

  const id = uid()
  sheet.appendRow([id, payload.hospital_id, type, name, ''])
  writeLog(payload.hospital_id, `Config Added: ${name}`, 'system', 'info', payload.admin_name, `type=${type}`)
  return jsonResponse({ id, name, type })
}

function handleDeleteConfigItem(payload, type, id) {
  if (!payload) return errorResponse('Unauthorized', 401)
  const sheet = getSheet('Config_Items')
  const rows = sheet.getDataRange().getValues()
  for (let i = 1; i < rows.length; i++) {
    if (rows[i][0] === id && rows[i][1] === payload.hospital_id) {
      sheet.deleteRow(i + 1)
      return jsonResponse({ deleted: true })
    }
  }
  return errorResponse('Item not found', 404)
}

// ─── Patients ─────────────────────────────────────────────────────────────────
function handleCreatePatient(body, payload) {
  if (!payload) return errorResponse('Unauthorized', 401)
  const { hospital_id, admin_name } = payload

  const { patient_name, uhid, doctor, mobile, email, admission_date, discharge_date,
    category_id, department_id, location_id, visit_type_id } = body

  if (!patient_name || !mobile || !visit_type_id) return errorResponse('patient_name, mobile, visit_type_id are required')

  // Find mapped form
  const forms = sheetToObjects(getSheet('Forms')).filter(f => f.hospital_id === hospital_id && f.visit_type_id === visit_type_id)
  const form = forms[0]
  const form_id = form?.id || ''

  // Resolve names from config
  const configItems = sheetToObjects(getSheet('Config_Items')).filter(r => r.hospital_id === hospital_id)
  const resolve = (id) => configItems.find(c => c.id === id)?.name || ''

  const id = uid()
  const feedback_link = `${FRONTEND_URL}/feedback/${id}`

  const sheet = getSheet('Patients')
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(['id', 'hospital_id', 'patient_name', 'uhid', 'doctor', 'mobile', 'email',
      'admission_date', 'discharge_date', 'category_id', 'department_id', 'location_id',
      'visit_type_id', 'form_id', 'feedback_link', 'feedback_status', 'created_at'])
  }
  sheet.appendRow([id, hospital_id, patient_name, uhid || '', doctor || '', mobile, email || '',
    admission_date || '', discharge_date || '', category_id || '', department_id || '', location_id || '',
    visit_type_id, form_id, feedback_link, 'pending', nowISO()])

  writeLog(hospital_id, `Patient Added: ${patient_name}`, 'patient', 'info', admin_name, `UHID: ${uhid}`)

  return jsonResponse({
    id,
    patient_name,
    feedback_link,
    form_id,
    department: resolve(department_id),
    category: resolve(category_id),
    location: resolve(location_id),
  })
}

function handleGetPatients(e, payload) {
  if (!payload) return errorResponse('Unauthorized', 401)
  const { hospital_id } = payload

  const { range = 'lifetime', department_id, category_id, location_id, search, page = 1 } = e.parameter
  const PAGE_SIZE = 20
  const cutoff = rangeToCutoff(range)

  const configItems = sheetToObjects(getSheet('Config_Items')).filter(r => r.hospital_id === hospital_id)
  const resolve = (id) => configItems.find(c => c.id === id)?.name || ''

  let patients = sheetToObjects(getSheet('Patients'))
    .filter(r => r.hospital_id === hospital_id && inRange(r.created_at, cutoff))

  if (department_id) patients = patients.filter(p => p.department_id === department_id)
  if (category_id) patients = patients.filter(p => p.category_id === category_id)
  if (location_id) patients = patients.filter(p => p.location_id === location_id)
  if (search) {
    const q = search.toLowerCase()
    patients = patients.filter(p => p.patient_name?.toLowerCase().includes(q) || p.uhid?.toLowerCase().includes(q))
  }

  patients.sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
  const total = patients.length
  const start = (Number(page) - 1) * PAGE_SIZE
  const paged = patients.slice(start, start + PAGE_SIZE).map(p => ({
    ...p,
    department: resolve(p.department_id),
    category: resolve(p.category_id),
    location: resolve(p.location_id),
  }))

  return jsonResponse({ patients: paged, total })
}

// ─── Forms ─────────────────────────────────────────────────────────────────────
function handleGetForms(e, payload) {
  if (!payload) return errorResponse('Unauthorized', 401)
  const forms = sheetToObjects(getSheet('Forms')).filter(f => f.hospital_id === payload.hospital_id)
  const parsed = forms.map(f => ({
    ...f,
    sections: f.sections_json ? JSON.parse(f.sections_json) : [],
  }))
  return jsonResponse({ forms: parsed })
}

function handleGetFormById(e, payload, id) {
  if (!payload) return errorResponse('Unauthorized', 401)
  const forms = sheetToObjects(getSheet('Forms'))
  const f = forms.find(r => r.id === id && r.hospital_id === payload.hospital_id)
  if (!f) return errorResponse('Form not found', 404)
  return jsonResponse({ ...f, sections: f.sections_json ? JSON.parse(f.sections_json) : [] })
}

function handleCreateForm(body, payload) {
  if (!payload) return errorResponse('Unauthorized', 401)
  const { name, visit_type_id, sections } = body
  if (!name || !visit_type_id) return errorResponse('name and visit_type_id required')

  const sheet = getSheet('Forms')
  if (sheet.getLastRow() === 0) sheet.appendRow(['id', 'hospital_id', 'name', 'visit_type_id', 'sections_json', 'created_at'])

  const id = uid()
  sheet.appendRow([id, payload.hospital_id, name, visit_type_id, JSON.stringify(sections || []), nowISO()])
  writeLog(payload.hospital_id, `Form Created: ${name}`, 'form', 'info', payload.admin_name, '')
  return jsonResponse({ id, name, visit_type_id, sections })
}

function handleUpdateForm(body, payload, id) {
  if (!payload) return errorResponse('Unauthorized', 401)
  const sheet = getSheet('Forms')
  const rows = sheet.getDataRange().getValues()
  const headers = rows[0]
  for (let i = 1; i < rows.length; i++) {
    if (rows[i][headers.indexOf('id')] === id && rows[i][headers.indexOf('hospital_id')] === payload.hospital_id) {
      if (body.name) sheet.getRange(i + 1, headers.indexOf('name') + 1).setValue(body.name)
      if (body.visit_type_id) sheet.getRange(i + 1, headers.indexOf('visit_type_id') + 1).setValue(body.visit_type_id)
      if (body.sections) sheet.getRange(i + 1, headers.indexOf('sections_json') + 1).setValue(JSON.stringify(body.sections))
      writeLog(payload.hospital_id, `Form Updated: ${body.name}`, 'form', 'info', payload.admin_name, '')
      return jsonResponse({ success: true })
    }
  }
  return errorResponse('Form not found', 404)
}

function handleDeleteForm(payload, id) {
  if (!payload) return errorResponse('Unauthorized', 401)
  const sheet = getSheet('Forms')
  const rows = sheet.getDataRange().getValues()
  const headers = rows[0]
  for (let i = 1; i < rows.length; i++) {
    if (rows[i][headers.indexOf('id')] === id && rows[i][headers.indexOf('hospital_id')] === payload.hospital_id) {
      sheet.deleteRow(i + 1)
      writeLog(payload.hospital_id, 'Form Deleted', 'form', 'info', payload.admin_name, `id=${id}`)
      return jsonResponse({ deleted: true })
    }
  }
  return errorResponse('Form not found', 404)
}

// ─── Logs ─────────────────────────────────────────────────────────────────────
function handleGetLogs(e, payload) {
  if (!payload) return errorResponse('Unauthorized', 401)
  const { range = 'lifetime', category, page = 1, limit = 25 } = e.parameter
  const cutoff = rangeToCutoff(range)
  const PAGE_SIZE = Number(limit) || 25

  let logs = sheetToObjects(getSheet('Logs'))
    .filter(r => r.hospital_id === payload.hospital_id && inRange(r.timestamp, cutoff))

  if (category) logs = logs.filter(l => l.category === category)
  logs.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))

  const total = logs.length
  const start = (Number(page) - 1) * PAGE_SIZE
  const paged = logs.slice(start, start + PAGE_SIZE)
  return jsonResponse({ logs: paged, total })
}

// ─── Analytics ────────────────────────────────────────────────────────────────
function handleGetAnalytics(e, payload) {
  if (!payload) return errorResponse('Unauthorized', 401)
  const { hospital_id } = payload
  const { range = 'lifetime', dept, visit_type, category } = e.parameter
  const cutoff = rangeToCutoff(range)

  const patients = sheetToObjects(getSheet('Patients')).filter(r => r.hospital_id === hospital_id && inRange(r.created_at, cutoff))
  const feedback = sheetToObjects(getSheet('Feedback')).filter(r => r.hospital_id === hospital_id && inRange(r.submitted_at, cutoff))
  const configItems = sheetToObjects(getSheet('Config_Items')).filter(r => r.hospital_id === hospital_id)
  const resolve = (id) => configItems.find(c => c.id === id)?.name || id

  // Filter feedback by dept/vt/cat via joining with patients
  const patientMap = {}
  patients.forEach(p => { patientMap[p.id] = p })

  let filteredFeedback = feedback
  if (dept || visit_type || category) {
    filteredFeedback = feedback.filter(f => {
      const p = patientMap[f.patient_id]
      if (!p) return false
      if (dept && resolve(p.department_id) !== dept) return false
      if (category && resolve(p.category_id) !== category) return false
      return true
    })
  }

  const ratings = filteredFeedback.map(f => Number(f.rating)).filter(Boolean)
  const avg = ratings.length ? (ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(2) : null
  const complaintRate = ratings.length ? Math.round((ratings.filter(r => r <= 2).length / ratings.length) * 100) : 0

  // Department-wise rating
  const deptRatingMap = {}
  filteredFeedback.forEach(f => {
    const p = patientMap[f.patient_id]
    if (!p || !f.rating) return
    const dname = resolve(p.department_id) || 'Unknown'
    if (!deptRatingMap[dname]) deptRatingMap[dname] = []
    deptRatingMap[dname].push(Number(f.rating))
  })
  const dept_ratings = Object.entries(deptRatingMap).map(([department, rs]) => ({
    department,
    avg_rating: (rs.reduce((a, b) => a + b, 0) / rs.length).toFixed(2),
  }))

  // Rating distribution
  const ratingDist = [1, 2, 3, 4, 5].map(r => ({
    rating: `${r}`,
    count: ratings.filter(v => v === r).length,
  }))

  // Funnel
  const googleReview = filteredFeedback.filter(f => f.google_review_reached === true || f.google_review_reached === 'TRUE')
  const funnel = {
    link_sent: patients.length,
    link_opened: patients.filter(p => p.feedback_status !== 'pending').length,
    form_started: filteredFeedback.length,
    submitted: filteredFeedback.length,
    google_review: googleReview.length,
  }

  // Trend (daily for last 30 days)
  const trend = buildTrend(filteredFeedback)

  // Unique lists for filter dropdowns
  const departments = [...new Set(patients.map(p => resolve(p.department_id)).filter(Boolean))]
  const visit_types = [...new Set(patients.map(p => {
    const vt = configItems.find(c => c.id === p.visit_type_id)
    return vt?.name
  }).filter(Boolean))]
  const categories = [...new Set(patients.map(p => resolve(p.category_id)).filter(Boolean))]

  return jsonResponse({
    total_responses: filteredFeedback.length,
    avg_rating: avg,
    doctor_rating: calcAvg(filteredFeedback.map(f => Number(f.doctor_rating))),
    nursing_rating: calcAvg(filteredFeedback.map(f => Number(f.nursing_rating))),
    cleanliness_score: calcAvg(filteredFeedback.map(f => Number(f.cleanliness))),
    complaint_rate: complaintRate,
    completion_rate: patients.length ? Math.round((filteredFeedback.length / patients.length) * 100) : 0,
    google_review_rate: filteredFeedback.length ? Math.round((googleReview.length / filteredFeedback.length) * 100) : 0,
    dept_ratings,
    rating_distribution: ratingDist,
    funnel,
    trend,
    departments,
    visit_types,
    categories,
  })
}

function handleGetFeedbackTable(e, payload) {
  if (!payload) return errorResponse('Unauthorized', 401)
  const { hospital_id } = payload
  const { range = 'lifetime', page = 1 } = e.parameter
  const PAGE_SIZE = 20
  const cutoff = rangeToCutoff(range)

  const patients = sheetToObjects(getSheet('Patients')).filter(r => r.hospital_id === hospital_id)
  const feedback = sheetToObjects(getSheet('Feedback')).filter(r => r.hospital_id === hospital_id && inRange(r.submitted_at, cutoff))
  const configItems = sheetToObjects(getSheet('Config_Items')).filter(r => r.hospital_id === hospital_id)
  const resolve = (id) => configItems.find(c => c.id === id)?.name || ''
  const patientMap = {}
  patients.forEach(p => { patientMap[p.id] = p })

  const enriched = feedback.map(f => {
    const p = patientMap[f.patient_id] || {}
    return {
      patient_name: p.patient_name,
      uhid: p.uhid,
      department: resolve(p.department_id),
      category: resolve(p.category_id),
      visit_type: resolve(p.visit_type_id),
      rating: f.rating,
      status: 'submitted',
      submitted_at: f.submitted_at,
    }
  })
  enriched.sort((a, b) => new Date(b.submitted_at) - new Date(a.submitted_at))

  const total = enriched.length
  const start = (Number(page) - 1) * PAGE_SIZE
  return jsonResponse({ feedback: enriched.slice(start, start + PAGE_SIZE), total })
}

// ─── Utility ──────────────────────────────────────────────────────────────────
function rangeToCutoff(range) {
  const now = Date.now()
  const map = { '24h': 86400000, '7d': 604800000, '1m': 2592000000, '3m': 7776000000, '6m': 15552000000, '1y': 31536000000 }
  return range === 'lifetime' ? null : new Date(now - map[range]).toISOString()
}

function inRange(dateStr, cutoff) {
  if (!cutoff) return true
  return dateStr && new Date(dateStr) >= new Date(cutoff)
}

function calcAvg(arr) {
  const valid = arr.filter(Boolean)
  if (!valid.length) return null
  return (valid.reduce((a, b) => a + b, 0) / valid.length).toFixed(2)
}

function buildTrend(feedback) {
  const map = {}
  feedback.forEach(f => {
    if (!f.submitted_at) return
    const date = f.submitted_at.slice(0, 10)
    if (!map[date]) map[date] = { date, ratings: [], responses: 0 }
    map[date].responses++
    if (f.rating) map[date].ratings.push(Number(f.rating))
  })
  return Object.values(map)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-30)
    .map(d => ({
      date: d.date,
      avg_rating: d.ratings.length ? (d.ratings.reduce((a, b) => a + b, 0) / d.ratings.length).toFixed(2) : null,
      responses: d.responses,
    }))
}
