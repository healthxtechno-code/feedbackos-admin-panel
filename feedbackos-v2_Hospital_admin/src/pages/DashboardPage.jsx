import { useState, useEffect } from 'react'
import { useAuth } from '../context/AuthContext'
import { dashboardAPI } from '../api/services'
import { getGreeting, fmtNum } from '../utils/helpers'
import { KPICard, RangeFilter, ErrorAlert, CardSkeleton } from '../components/common'
import {
  Users, CheckCircle, XCircle, Star,
  UserPlus, FileText, ClipboardList, BarChart3,
  ArrowRight, TrendingUp
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'

const QUICK_ACTIONS = [
  { label: 'Add Patient', desc: 'Register a new patient & generate link', icon: UserPlus, path: '/patients', color: 'bg-teal-50 text-teal-600 border-teal-100' },
  { label: 'Feedback Forms', desc: 'Manage forms by visit type', icon: FileText, path: '/forms', color: 'bg-blue-50 text-blue-600 border-blue-100' },
  { label: 'Activity Logs', desc: 'Review all system actions', icon: ClipboardList, path: '/logs', color: 'bg-violet-50 text-violet-600 border-violet-100' },
  { label: 'Analytics', desc: 'Deep insights & reports', icon: BarChart3, path: '/analytics', color: 'bg-amber-50 text-amber-600 border-amber-100' },
]

export default function DashboardPage() {
  const { auth } = useAuth()
  const navigate = useNavigate()
  const [range, setRange] = useState('lifetime')
  const [kpis, setKpis] = useState(null)
  const [hospital, setHospital] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const greeting = getGreeting()

  const fetchData = async () => {
    setLoading(true)
    setError(null)
    try {
      const [kpiRes, hospRes] = await Promise.all([
        dashboardAPI.getKPIs(range),
        dashboardAPI.getHospitalInfo(),
      ])
      setKpis(kpiRes.data)
      setHospital(hospRes.data)
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load dashboard data')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchData() }, [range])

  return (
    <div className="space-y-6">
      {/* Hospital Header */}
      <div className="card !p-5 flex flex-col sm:flex-row gap-4 items-start sm:items-center">
        {hospital?.logo ? (
          <img src={hospital.logo} alt="Hospital Logo" className="w-14 h-14 rounded-xl object-cover border border-slate-100 flex-shrink-0" />
        ) : (
          <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-teal-100 to-teal-200 flex items-center justify-center flex-shrink-0">
            <span className="text-xl font-bold text-teal-700">
              {(hospital?.name || auth?.hospital_name || 'H')[0]}
            </span>
          </div>
        )}
        <div className="flex-1 min-w-0">
          <p className="text-xs font-semibold text-teal-600 uppercase tracking-wide mb-0.5">
            {greeting}, {auth?.admin_name || 'Admin'} 👋
          </p>
          <h2 className="text-lg font-bold text-slate-800 truncate">
            {hospital?.name || auth?.hospital_name || '—'}
          </h2>
          {hospital?.address && (
            <p className="text-sm text-slate-500 truncate">{hospital.address}</p>
          )}
        </div>
        <div className="text-right flex-shrink-0 hidden sm:block">
          {hospital?.phone && <p className="text-xs text-slate-500">{hospital.phone}</p>}
          {hospital?.email && <p className="text-xs text-slate-500">{hospital.email}</p>}
          {hospital?.admin_name && <p className="text-xs font-medium text-slate-600 mt-1">{hospital.admin_name}</p>}
        </div>
      </div>

      {/* KPI Section */}
      <div>
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-4">
          <h2 className="text-base font-bold text-slate-700 flex-1">Overview</h2>
          <RangeFilter value={range} onChange={setRange} />
        </div>

        {error && <ErrorAlert message={error} onRetry={fetchData} />}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <KPICard
            icon={Users}
            label="Total Patients"
            value={fmtNum(kpis?.total_patients)}
            color="teal"
            loading={loading}
          />
          <KPICard
            icon={CheckCircle}
            label="Feedback Submitted"
            value={fmtNum(kpis?.feedback_submitted)}
            sub={kpis?.total_patients ? `${Math.round((kpis.feedback_submitted / kpis.total_patients) * 100)}% completion` : undefined}
            color="emerald"
            loading={loading}
          />
          <KPICard
            icon={XCircle}
            label="Not Submitted"
            value={fmtNum(kpis?.feedback_not_submitted)}
            color="rose"
            loading={loading}
          />
          <KPICard
            icon={Star}
            label="Reached Google Review"
            value={fmtNum(kpis?.google_review_reached)}
            sub={kpis?.feedback_submitted ? `${Math.round((kpis.google_review_reached / kpis.feedback_submitted) * 100)}% of submitted` : undefined}
            color="amber"
            loading={loading}
          />
        </div>
      </div>

      {/* Performance bar */}
      {kpis && !loading && (
        <div className="card !p-5">
          <div className="flex items-center gap-2 mb-3">
            <TrendingUp className="w-4 h-4 text-teal-600" />
            <h3 className="text-sm font-bold text-slate-700">Feedback Completion Rate</h3>
            <span className="ml-auto text-sm font-bold text-teal-600">
              {kpis.total_patients ? Math.round((kpis.feedback_submitted / kpis.total_patients) * 100) : 0}%
            </span>
          </div>
          <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-teal-400 to-teal-600 rounded-full transition-all duration-700"
              style={{ width: `${kpis.total_patients ? Math.round((kpis.feedback_submitted / kpis.total_patients) * 100) : 0}%` }}
            />
          </div>
          <div className="flex justify-between mt-2">
            <span className="text-xs text-slate-400">{kpis.feedback_submitted ?? 0} submitted</span>
            <span className="text-xs text-slate-400">{kpis.total_patients ?? 0} total</span>
          </div>
        </div>
      )}

      {/* Quick Actions */}
      <div>
        <h2 className="text-base font-bold text-slate-700 mb-4">Quick Actions</h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {QUICK_ACTIONS.map(({ label, desc, icon: Icon, path, color }) => (
            <button
              key={path}
              onClick={() => navigate(path)}
              className={`card !p-4 text-left border hover:shadow-card-hover transition-all duration-200 group`}
            >
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center border mb-3 ${color}`}>
                <Icon className="w-5 h-5" />
              </div>
              <p className="text-sm font-bold text-slate-800 mb-1">{label}</p>
              <p className="text-xs text-slate-500 leading-relaxed">{desc}</p>
              <div className="flex items-center gap-1 text-xs font-semibold mt-3 text-slate-400 group-hover:text-teal-600 transition-colors">
                Open <ArrowRight className="w-3 h-3" />
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
