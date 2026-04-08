import { useState, useEffect, useCallback } from 'react'
import { analyticsAPI } from '../api/services'
import { fmtNum, toISTDate, RANGE_OPTIONS } from '../utils/helpers'
import { PageHeader, KPICard, RangeFilter, ErrorAlert, Pagination, Spinner } from '../components/common'
import {
  BarChart, Bar, PieChart, Pie, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  Cell, Legend, FunnelChart, Funnel, LabelList
} from 'recharts'
import {
  Users, CheckCircle, XCircle, Star, TrendingUp,
  Download, AlertTriangle, Award, Filter
} from 'lucide-react'
import * as XLSX from 'xlsx'

const PIE_COLORS = ['#f43f5e', '#f97316', '#eab308', '#22c55e', '#0d9488']
const BAR_COLOR = '#0d9488'

export default function AnalyticsPage() {
  const [range, setRange] = useState('lifetime')
  const [deptFilter, setDeptFilter] = useState('')
  const [vtFilter, setVtFilter] = useState('')
  const [catFilter, setCatFilter] = useState('')

  const [overview, setOverview] = useState(null)
  const [feedbackTable, setFeedbackTable] = useState([])
  const [tableTotal, setTableTotal] = useState(0)
  const [tablePage, setTablePage] = useState(1)

  const [loading, setLoading] = useState(true)
  const [tableLoading, setTableLoading] = useState(true)
  const [error, setError] = useState(null)

  const fetchOverview = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await analyticsAPI.getOverview({ range, dept: deptFilter, visit_type: vtFilter, category: catFilter })
      setOverview(res.data)
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load analytics')
    } finally {
      setLoading(false)
    }
  }, [range, deptFilter, vtFilter, catFilter])

  const fetchTable = useCallback(async () => {
    setTableLoading(true)
    try {
      const res = await analyticsAPI.getFeedbackTable({ range, dept: deptFilter, visit_type: vtFilter, category: catFilter, page: tablePage })
      setFeedbackTable(res.data.feedback || [])
      setTableTotal(res.data.total || 0)
    } catch {
      // silent
    } finally {
      setTableLoading(false)
    }
  }, [range, deptFilter, vtFilter, catFilter, tablePage])

  useEffect(() => { fetchOverview() }, [fetchOverview])
  useEffect(() => { fetchTable() }, [fetchTable])

  const exportExcel = () => {
    const wb = XLSX.utils.book_new()
    // KPI sheet
    if (overview) {
      const kpiData = [
        ['Metric', 'Value'],
        ['Total Responses', overview.total_responses],
        ['Average Rating', overview.avg_rating],
        ['Doctor Rating', overview.doctor_rating],
        ['Nursing Rating', overview.nursing_rating],
        ['Cleanliness Score', overview.cleanliness_score],
        ['Complaint Rate (%)', overview.complaint_rate],
      ]
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(kpiData), 'KPIs')
    }
    // Feedback table
    const tableData = [
      ['Patient', 'UHID', 'Department', 'Category', 'Visit Type', 'Rating', 'Status', 'Date'],
      ...feedbackTable.map(f => [f.patient_name, f.uhid, f.department, f.category, f.visit_type, f.rating, f.status, toISTDate(f.submitted_at)])
    ]
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(tableData), 'Feedback Data')
    XLSX.writeFile(wb, `analytics-report-${range}-${Date.now()}.xlsx`)
  }

  const totalPages = Math.ceil(tableTotal / 20)

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics"
        subtitle="Comprehensive feedback insights and performance metrics"
        action={
          <button className="btn-secondary" onClick={exportExcel}>
            <Download className="w-4 h-4" /> Export Excel
          </button>
        }
      />

      {/* Filters */}
      <div className="card !p-4 space-y-3">
        <RangeFilter value={range} onChange={(v) => { setRange(v); setTablePage(1) }} />
        <div className="flex flex-wrap gap-2">
          {overview?.departments && (
            <select className="input !py-1.5 !text-xs w-auto" value={deptFilter} onChange={e => setDeptFilter(e.target.value)}>
              <option value="">All Departments</option>
              {overview.departments.map(d => <option key={d} value={d}>{d}</option>)}
            </select>
          )}
          {overview?.visit_types && (
            <select className="input !py-1.5 !text-xs w-auto" value={vtFilter} onChange={e => setVtFilter(e.target.value)}>
              <option value="">All Visit Types</option>
              {overview.visit_types.map(v => <option key={v} value={v}>{v}</option>)}
            </select>
          )}
          {overview?.categories && (
            <select className="input !py-1.5 !text-xs w-auto" value={catFilter} onChange={e => setCatFilter(e.target.value)}>
              <option value="">All Categories</option>
              {overview.categories.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          )}
        </div>
      </div>

      {error && <ErrorAlert message={error} onRetry={fetchOverview} />}

      {/* KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        <KPICard icon={Users} label="Total Responses" value={fmtNum(overview?.total_responses)} color="teal" loading={loading} />
        <KPICard icon={Star} label="Avg Overall Rating" value={overview?.avg_rating ? `${overview.avg_rating}/5` : '—'} color="amber" loading={loading} />
        <KPICard icon={CheckCircle} label="Doctor Rating" value={overview?.doctor_rating ? `${overview.doctor_rating}/5` : '—'} color="blue" loading={loading} />
        <KPICard icon={Award} label="Nursing Rating" value={overview?.nursing_rating ? `${overview.nursing_rating}/5` : '—'} color="violet" loading={loading} />
        <KPICard icon={TrendingUp} label="Cleanliness Score" value={overview?.cleanliness_score ? `${overview.cleanliness_score}/5` : '—'} color="emerald" loading={loading} />
        <KPICard icon={AlertTriangle} label="Complaint Rate" value={overview?.complaint_rate ? `${overview.complaint_rate}%` : '—'} color="rose" loading={loading} />
        <KPICard icon={CheckCircle} label="Feedback Completion" value={overview?.completion_rate ? `${overview.completion_rate}%` : '—'} color="teal" loading={loading} />
        <KPICard icon={Star} label="Google Review Rate" value={overview?.google_review_rate ? `${overview.google_review_rate}%` : '—'} color="amber" loading={loading} />
      </div>

      {/* Charts row 1 */}
      {!loading && overview && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Department-wise Rating */}
          {overview.dept_ratings?.length > 0 && (
            <div className="card">
              <h3 className="text-sm font-bold text-slate-700 mb-4">Department-wise Rating</h3>
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={overview.dept_ratings} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="department" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                  <YAxis domain={[0, 5]} tick={{ fontSize: 11, fill: '#94a3b8' }} />
                  <Tooltip contentStyle={{ borderRadius: 12, border: 'none', boxShadow: '0 4px 20px rgba(0,0,0,0.08)', fontSize: 12 }} />
                  <Bar dataKey="avg_rating" fill={BAR_COLOR} radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Rating Distribution Pie */}
          {overview.rating_distribution?.length > 0 && (
            <div className="card">
              <h3 className="text-sm font-bold text-slate-700 mb-4">Rating Distribution</h3>
              <ResponsiveContainer width="100%" height={240}>
                <PieChart>
                  <Pie
                    data={overview.rating_distribution}
                    dataKey="count"
                    nameKey="rating"
                    cx="50%"
                    cy="50%"
                    outerRadius={90}
                    innerRadius={50}
                    paddingAngle={3}
                    label={({ rating, percent }) => `${rating}★ ${(percent * 100).toFixed(0)}%`}
                    labelLine={false}
                  >
                    {overview.rating_distribution.map((_, i) => (
                      <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius: 12, border: 'none', fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      )}

      {/* Trend line chart */}
      {!loading && overview?.trend?.length > 0 && (
        <div className="card">
          <h3 className="text-sm font-bold text-slate-700 mb-4">Rating Trend Over Time</h3>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={overview.trend} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#94a3b8' }} />
              <YAxis domain={[0, 5]} tick={{ fontSize: 11, fill: '#94a3b8' }} />
              <Tooltip contentStyle={{ borderRadius: 12, border: 'none', boxShadow: '0 4px 20px rgba(0,0,0,0.08)', fontSize: 12 }} />
              <Line type="monotone" dataKey="avg_rating" stroke="#0d9488" strokeWidth={2.5} dot={{ fill: '#0d9488', strokeWidth: 0, r: 4 }} />
              <Line type="monotone" dataKey="responses" stroke="#6366f1" strokeWidth={2} dot={false} strokeDasharray="5 3" />
              <Legend />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Conversion Funnel */}
      {!loading && overview?.funnel && (
        <div className="card">
          <h3 className="text-sm font-bold text-slate-700 mb-4">Patient Feedback Journey (Funnel)</h3>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2">
            {[
              { label: 'Link Sent', value: overview.funnel.link_sent, color: 'bg-teal-500' },
              { label: 'Link Opened', value: overview.funnel.link_opened, color: 'bg-teal-400' },
              { label: 'Form Started', value: overview.funnel.form_started, color: 'bg-blue-400' },
              { label: 'Submitted', value: overview.funnel.submitted, color: 'bg-emerald-500' },
              { label: 'Google Review', value: overview.funnel.google_review, color: 'bg-amber-500' },
            ].map((step, i, arr) => {
              const pct = arr[0].value ? Math.round((step.value / arr[0].value) * 100) : 0
              return (
                <div key={step.label} className="flex flex-col sm:flex-row items-center gap-2 flex-1">
                  <div className="text-center w-full">
                    <div className={`${step.color} text-white rounded-xl py-4 px-3 text-center`}>
                      <p className="text-xl font-bold">{fmtNum(step.value)}</p>
                      <p className="text-xs font-semibold opacity-90 mt-1">{step.label}</p>
                      <p className="text-xs opacity-75">{pct}%</p>
                    </div>
                  </div>
                  {i < arr.length - 1 && <div className="text-slate-300 text-lg hidden sm:block">→</div>}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Feedback Table */}
      <div className="card !p-0 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100">
          <h3 className="text-sm font-bold text-slate-700">Patient Feedback Records</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-50 border-b border-slate-100">
              <tr>
                {['Patient', 'UHID', 'Department', 'Visit Type', 'Category', 'Rating', 'Status', 'Date'].map(h => (
                  <th key={h} className="table-header whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {tableLoading ? (
                [...Array(5)].map((_, i) => (
                  <tr key={i} className="border-b border-slate-50">
                    {[...Array(8)].map((_, j) => <td key={j} className="px-4 py-3.5"><div className="skeleton h-3 w-full" /></td>)}
                  </tr>
                ))
              ) : feedbackTable.length === 0 ? (
                <tr><td colSpan={8} className="text-center py-10 text-slate-400 text-sm">No feedback data for this filter</td></tr>
              ) : feedbackTable.map((f, i) => (
                <tr key={i} className="hover:bg-slate-50/70 transition-colors">
                  <td className="table-cell font-semibold text-slate-800 whitespace-nowrap">{f.patient_name}</td>
                  <td className="table-cell font-mono text-xs">{f.uhid}</td>
                  <td className="table-cell whitespace-nowrap">{f.department || '—'}</td>
                  <td className="table-cell whitespace-nowrap">{f.visit_type || '—'}</td>
                  <td className="table-cell whitespace-nowrap">{f.category || '—'}</td>
                  <td className="table-cell">
                    {f.rating ? (
                      <div className="flex items-center gap-1">
                        <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                        <span className="text-sm font-semibold">{f.rating}</span>
                      </div>
                    ) : '—'}
                  </td>
                  <td className="table-cell">
                    <span className={f.status === 'submitted' ? 'badge-success' : f.status === 'opened' ? 'badge-info' : 'badge-warning'}>
                      {f.status}
                    </span>
                  </td>
                  <td className="table-cell text-xs whitespace-nowrap">{toISTDate(f.submitted_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="border-t border-slate-100">
          <Pagination page={tablePage} totalPages={totalPages} onPage={setTablePage} />
        </div>
      </div>
    </div>
  )
}
