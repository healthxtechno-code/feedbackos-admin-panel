import { format, formatDistanceToNow } from 'date-fns'

// IST greeting
export function getGreeting() {
  const now = new Date()
  const ist = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }))
  const hour = ist.getHours()
  if (hour < 12) return 'Good Morning'
  if (hour < 17) return 'Good Afternoon'
  return 'Good Evening'
}

// Format timestamp to IST display
export function toIST(dateStr) {
  if (!dateStr) return '—'
  const date = new Date(dateStr)
  return date.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })
}

export function toISTDate(dateStr) {
  if (!dateStr) return '—'
  const date = new Date(dateStr)
  return date.toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

export function timeAgo(dateStr) {
  if (!dateStr) return '—'
  return formatDistanceToNow(new Date(dateStr), { addSuffix: true })
}

// Copy to clipboard
export async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

// WhatsApp share
export function whatsappShare(link, patientName) {
  const msg = encodeURIComponent(
    `Dear ${patientName},\n\nThank you for choosing us. Please share your feedback using the link below:\n${link}\n\nYour feedback helps us improve.`
  )
  window.open(`https://wa.me/?text=${msg}`, '_blank')
}

// Range label
export const RANGE_OPTIONS = [
  { value: 'lifetime', label: 'Lifetime' },
  { value: '24h', label: '24 Hours' },
  { value: '7d', label: '7 Days' },
  { value: '1m', label: '1 Month' },
  { value: '3m', label: '3 Months' },
  { value: '6m', label: '6 Months' },
  { value: '1y', label: '1 Year' },
]

// Format number
export function fmtNum(n) {
  if (n === null || n === undefined) return '—'
  if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M'
  if (n >= 1000) return (n / 1000).toFixed(1) + 'K'
  return String(n)
}

// Truncate
export function truncate(str, len = 40) {
  if (!str) return ''
  return str.length > len ? str.slice(0, len) + '…' : str
}

// Log category badge
export const LOG_CATEGORIES = {
  auth: { label: 'Auth', color: 'badge-info' },
  patient: { label: 'Patient', color: 'badge-success' },
  feedback: { label: 'Feedback', color: 'badge-warning' },
  form: { label: 'Form', color: 'badge-neutral' },
  system: { label: 'System', color: 'badge-danger' },
}

// Status badge
export function statusBadgeClass(status) {
  const map = {
    submitted: 'badge-success',
    pending: 'badge-warning',
    not_submitted: 'badge-danger',
    opened: 'badge-info',
  }
  return map[status] || 'badge-neutral'
}
