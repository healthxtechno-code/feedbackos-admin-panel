import { useState, useEffect } from 'react'
import { configAPI, dashboardAPI } from '../api/services'
import { PageHeader, ErrorAlert, Spinner } from '../components/common'
import toast from 'react-hot-toast'
import { Plus, Trash2, Loader2, Building2, Tag, MapPin, Stethoscope, GitBranch, Save } from 'lucide-react'

const CONFIG_SECTIONS = [
  { key: 'categories', label: 'Billing Categories', icon: Tag, placeholder: 'e.g. PMJAY, Cashless, CGHS' },
  { key: 'departments', label: 'Departments', icon: Stethoscope, placeholder: 'e.g. Cardiology, Orthopaedics' },
  { key: 'locations', label: 'Patient Locations', icon: MapPin, placeholder: 'e.g. ICU - Bed 3, Ward B' },
  { key: 'visit_types', label: 'Visit Types', icon: GitBranch, placeholder: 'e.g. OPD Visit, IPD Admission' },
]

export default function ProfilePage() {
  const [hospital, setHospital] = useState(null)
  const [config, setConfig] = useState({ categories: [], departments: [], locations: [], visit_types: [] })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const [newItems, setNewItems] = useState({ categories: '', departments: '', locations: '', visit_types: '' })
  const [saving, setSaving] = useState({})
  const [deleting, setDeleting] = useState({})

  const fetchAll = async () => {
    setLoading(true)
    setError(null)
    try {
      const [hospRes, cfgRes] = await Promise.all([dashboardAPI.getHospitalInfo(), configAPI.getAll()])
      setHospital(hospRes.data)
      setConfig(cfgRes.data)
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load profile data')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchAll() }, [])

  const handleAddItem = async (type) => {
    const name = newItems[type]?.trim()
    if (!name) { toast.error('Please enter a name'); return }
    setSaving(s => ({ ...s, [type]: true }))
    try {
      const res = await configAPI.addConfigItem(type, name)
      setConfig(c => ({ ...c, [type]: [...(c[type] || []), res.data] }))
      setNewItems(n => ({ ...n, [type]: '' }))
      toast.success('Added successfully')
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to add item')
    } finally {
      setSaving(s => ({ ...s, [type]: false }))
    }
  }

  const handleDeleteItem = async (type, id) => {
    const key = `${type}-${id}`
    setDeleting(d => ({ ...d, [key]: true }))
    try {
      await configAPI.deleteConfigItem(type, id)
      setConfig(c => ({ ...c, [type]: c[type].filter(i => i.id !== id) }))
      toast.success('Deleted')
    } catch {
      toast.error('Failed to delete')
    } finally {
      setDeleting(d => ({ ...d, [key]: false }))
    }
  }

  if (loading) return <div className="flex justify-center py-20"><Spinner /></div>
  if (error) return <ErrorAlert message={error} onRetry={fetchAll} />

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        title="Profile & Settings"
        subtitle="Manage hospital info and configure dropdown options"
      />

      {/* Hospital Info */}
      <div className="card">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-9 h-9 rounded-xl bg-teal-50 flex items-center justify-center">
            <Building2 className="w-5 h-5 text-teal-600" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-800">Hospital Information</h2>
            <p className="text-xs text-slate-400">Synced from Owner Panel</p>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4">
          {[
            { label: 'Hospital Name', value: hospital?.name },
            { label: 'Admin Name', value: hospital?.admin_name },
            { label: 'Address', value: hospital?.address },
            { label: 'Phone', value: hospital?.phone },
            { label: 'Email', value: hospital?.email },
            { label: 'Hospital ID', value: hospital?.hospital_id },
          ].map(({ label, value }) => (
            <div key={label}>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-1">{label}</p>
              <p className="text-sm text-slate-700 font-medium">{value || '—'}</p>
            </div>
          ))}
        </div>
        <p className="text-xs text-slate-400 mt-4 pt-4 border-t border-slate-100">
          To update hospital details, please contact your Owner Panel administrator.
        </p>
      </div>

      {/* Dynamic Config Sections */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {CONFIG_SECTIONS.map(({ key, label, icon: Icon, placeholder }) => (
          <div key={key} className="card">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-8 h-8 rounded-lg bg-teal-50 flex items-center justify-center">
                <Icon className="w-4 h-4 text-teal-600" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-800">{label}</h3>
                <p className="text-xs text-slate-400">{config[key]?.length || 0} configured</p>
              </div>
            </div>

            {/* List */}
            <div className="space-y-1.5 mb-3 max-h-48 overflow-y-auto">
              {(config[key] || []).length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-3">No {label.toLowerCase()} added yet</p>
              ) : (config[key] || []).map(item => {
                const k = `${key}-${item.id}`
                return (
                  <div key={item.id} className="flex items-center gap-2 py-1.5 px-3 rounded-lg bg-slate-50 border border-slate-100 group">
                    <p className="flex-1 text-sm text-slate-700">{item.name}</p>
                    <button
                      onClick={() => handleDeleteItem(key, item.id)}
                      disabled={deleting[k]}
                      className="text-slate-300 group-hover:text-red-400 transition-colors disabled:opacity-50"
                    >
                      {deleting[k] ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                )
              })}
            </div>

            {/* Add new */}
            <div className="flex gap-2">
              <input
                className="input flex-1 !py-2 !text-xs"
                placeholder={placeholder}
                value={newItems[key]}
                onChange={e => setNewItems(n => ({ ...n, [key]: e.target.value }))}
                onKeyDown={e => e.key === 'Enter' && handleAddItem(key)}
              />
              <button
                className="btn-primary !py-2 !px-3"
                onClick={() => handleAddItem(key)}
                disabled={saving[key]}
              >
                {saving[key] ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Visit type note */}
      <div className="flex gap-3 p-4 rounded-xl bg-amber-50 border border-amber-100">
        <GitBranch className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-semibold text-amber-800">About Visit Types</p>
          <p className="text-xs text-amber-700 mt-1">
            Each visit type must be mapped to a feedback form in the <strong>Feedback Forms</strong> module.
            Without a mapped form, the patient link will not display a feedback survey.
          </p>
        </div>
      </div>
    </div>
  )
}
