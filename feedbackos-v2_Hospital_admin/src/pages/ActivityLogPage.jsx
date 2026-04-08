import { useState, useEffect, useCallback } from 'react'
import { logsAPI } from '../api/services'
import { toIST, RANGE_OPTIONS, LOG_CATEGORIES } from '../utils/helpers'
import { PageHeader, ErrorAlert, Pagination } from '../components/common'
import { Download, LogIn, UserPlus, FileText, Settings, MessageSquare, RefreshCw } from 'lucide-react'
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'

const CATEGORIES = [
  { value: '', label: 'All Categories' },
  { value: 'auth', label: 'Authentication' },
  { value: 'patient', label: 'Patient Actions' },
  { value: 'feedback', label: 'Feedback' },
  { value: 'form', label: 'Form Management' },
  { value: 'system', label: 'System' },
]

const LOG_ICONS = {
  auth: LogIn,
  patient: UserPlus,
  form: FileText,
  system: Settings,
  feedback: MessageSquare,
}

const LOG_COLORS = {
  success: 'bg-emerald-50 text-emerald-600 border-emerald-100',
  failed: 'bg-red-50 text-red-600 border-red-100',
  info: 'bg-blue-50 text-blue-600 border-blue-100',
  warning: 'bg-amber-50 text-amber-600 border-amber-100',
}

export default function ActivityLogPage() {
  const [logs, setLogs] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [page, setPage] = useState(1)
  const [range, setRange] = useState('lifetime')
  const [category, setCategory] = useState('')
  const [exporting, setExporting] = useState(false)

  const fetchLogs = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await logsAPI.getAll({ page, range, category })
      setLogs(res.data.logs || [])
      setTotal(res.data.total || 0)
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load activity logs')
    } finally {
      setLoading(false)
    }
  }, [page, range, category])

  useEffect(() => { fetchLogs() }, [fetchLogs])

  const exportPDF = async () => {
    setExporting(true)
    try {
      const res = await logsAPI.getAll({ range, category, limit: 10000 })
      const allLogs = res.data.logs || []
      const doc = new jsPDF()
      doc.setFontSize(16)
      doc.setFont('helvetica', 'bold')
      doc.text('Activity Log Report', 14, 18)
      doc.setFontSize(10)
      doc.setFont('helvetica', 'normal')
      doc.text(`Generated: ${new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}`, 14, 26)
      doc.text(`Filter: ${RANGE_OPTIONS.find(r => r.value === range)?.label || range} · ${CATEGORIES.find(c => c.value === category)?.label || 'All'}`, 14, 32)
      autoTable(doc, {
        startY: 38,
        head: [['#', 'Date & Time (IST)', 'Category', 'Event', 'Actor', 'Details']],
        body: allLogs.map((l, i) => [
          i + 1,
          toIST(l.timestamp),
          l.category || '—',
          l.event || '—',
          l.actor || '—',
          l.details || '—',
        ]),
        styles: { fontSize: 8, cellPadding: 3 },
        headStyles: { fillColor: [13, 148, 136] },
      })
      doc.save(`activity-log-${range}-${Date.now()}.pdf`)
    } catch {
      import('react-hot-toast').then(m => m.default.error('Export failed'))
    } finally {
      setExporting(false)
    }
  }

  const totalPages = Math.ceil(total / 25)

  return (
    <div className="space-y-6">
      <PageHeader
        title="Activity Log"
        subtitle="Complete audit trail of all hospital admin actions"
        action={
          <button className="btn-secondary" onClick={exportPDF} disabled={exporting}>
            <Download className="w-4 h-4" />
            {exporting ? 'Exporting...' : 'Export PDF'}
          </button>
        }
      />

      {/* Filters */}
      <div className="card !p-4 flex flex-wrap gap-3 items-center">
        <select
          className="input !py-1.5 !text-xs w-auto"
          value={range}
          onChange={e => { setRange(e.target.value); setPage(1) }}
        >
          {RANGE_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <select
          className="input !py-1.5 !text-xs w-auto"
          value={category}
          onChange={e => { setCategory(e.target.value); setPage(1) }}
        >
          {CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
        </select>
        <div className="ml-auto flex items-center gap-2 text-xs text-slate-500">
          <span className="font-medium">{total}</span> events
          <button onClick={fetchLogs} className="p-1.5 rounded-lg hover:bg-slate-100 transition-colors">
            <RefreshCw className="w-3.5 h-3.5 text-slate-400" />
          </button>
        </div>
      </div>

      {error && <ErrorAlert message={error} onRetry={fetchLogs} />}

      {/* Log list */}
      <div className="space-y-2">
        {loading ? (
          [...Array(8)].map((_, i) => (
            <div key={i} className="card !p-4 flex gap-4 animate-pulse">
              <div className="skeleton w-9 h-9 rounded-xl flex-shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="skeleton h-3 w-48" />
                <div className="skeleton h-3 w-32" />
              </div>
              <div className="skeleton h-3 w-24" />
            </div>
          ))
        ) : logs.length === 0 ? (
          <div className="card text-center py-12">
            <p className="text-slate-400 text-sm">No activity logs found for this filter</p>
          </div>
        ) : logs.map((log) => {
          const Icon = LOG_ICONS[log.category] || Settings
          const catInfo = LOG_CATEGORIES[log.category]
          const colorClass = LOG_COLORS[log.level] || LOG_COLORS.info
          return (
            <div key={log.id} className="card !p-4 flex items-start gap-4 hover:shadow-card-hover transition-shadow duration-200">
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 border ${colorClass}`}>
                <Icon className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <p className="text-sm font-semibold text-slate-800">{log.event}</p>
                  {catInfo && <span className={catInfo.color}>{catInfo.label}</span>}
                </div>
                {log.details && <p className="text-xs text-slate-500 line-clamp-1">{log.details}</p>}
                {log.actor && <p className="text-xs text-slate-400 mt-0.5">by {log.actor}</p>}
              </div>
              <p className="text-xs text-slate-400 whitespace-nowrap flex-shrink-0">{toIST(log.timestamp)}</p>
            </div>
          )
        })}
      </div>

      <Pagination page={page} totalPages={totalPages} onPage={setPage} />
    </div>
  )
}
