import { useState, useEffect, useCallback } from 'react'
import { patientAPI, configAPI } from '../api/services'
import { copyToClipboard, whatsappShare, toISTDate, RANGE_OPTIONS } from '../utils/helpers'
import {
  PageHeader, Modal, ErrorAlert, Pagination, Spinner, Select
} from '../components/common'
import toast from 'react-hot-toast'
import {
  UserPlus, Copy, MessageCircle, Search, Filter,
  Link2, ChevronDown, RefreshCw, Loader2, Eye
} from 'lucide-react'

const INITIAL_FORM = {
  patient_name: '', uhid: '', doctor: '', mobile: '', email: '',
  admission_date: '', discharge_date: '',
  category_id: '', department_id: '', location_id: '', visit_type_id: '',
}

export default function AddPatientPage() {
  const [config, setConfig] = useState({ categories: [], departments: [], locations: [], visit_types: [] })
  const [configLoading, setConfigLoading] = useState(true)

  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState(INITIAL_FORM)
  const [submitting, setSubmitting] = useState(false)
  const [generatedLink, setGeneratedLink] = useState(null)

  // Patient list state
  const [patients, setPatients] = useState([])
  const [totalPatients, setTotalPatients] = useState(0)
  const [listLoading, setListLoading] = useState(true)
  const [listError, setListError] = useState(null)
  const [page, setPage] = useState(1)

  // Filters
  const [filters, setFilters] = useState({ range: 'lifetime', department_id: '', category_id: '', location_id: '', discharge_date: '', search: '' })

  // Visit type determines IPD/OPD fields
  const selectedVisitType = config.visit_types.find(v => v.id === form.visit_type_id)
  const isIPD = selectedVisitType?.type === 'ipd' || selectedVisitType?.requires_admission

  const fetchConfig = async () => {
    try {
      const res = await configAPI.getAll()
      setConfig(res.data)
    } catch {
      toast.error('Failed to load form configuration')
    } finally {
      setConfigLoading(false)
    }
  }

  const fetchPatients = useCallback(async () => {
    setListLoading(true)
    setListError(null)
    try {
      const params = { page, ...filters }
      const res = await patientAPI.getAll(params)
      setPatients(res.data.patients || [])
      setTotalPatients(res.data.total || 0)
    } catch (err) {
      setListError(err?.response?.data?.message || 'Failed to load patient records')
    } finally {
      setListLoading(false)
    }
  }, [page, filters])

  useEffect(() => { fetchConfig() }, [])
  useEffect(() => { fetchPatients() }, [fetchPatients])

  const handleFormChange = (e) => {
    const { name, value } = e.target
    setForm(f => ({ ...f, [name]: value }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.patient_name || !form.mobile || !form.visit_type_id) {
      toast.error('Patient name, mobile, and visit type are required')
      return
    }
    setSubmitting(true)
    try {
      const res = await patientAPI.create(form)
      setGeneratedLink(res.data)
      toast.success('Patient registered & link generated!')
      setForm(INITIAL_FORM)
      fetchPatients()
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to create patient')
    } finally {
      setSubmitting(false)
    }
  }

  const handleCopy = async (link, name) => {
    const ok = await copyToClipboard(link)
    if (ok) toast.success('Link copied!')
    else toast.error('Could not copy link')
  }

  const handleWhatsApp = (link, name) => whatsappShare(link, name)

  const resetForm = () => {
    setForm(INITIAL_FORM)
    setGeneratedLink(null)
    setShowForm(false)
  }

  const totalPages = Math.ceil(totalPatients / 20)

  return (
    <div className="space-y-6">
      <PageHeader
        title="Patients"
        subtitle="Register patients and manage generated feedback links"
        action={
          <button className="btn-primary" onClick={() => setShowForm(true)}>
            <UserPlus className="w-4 h-4" /> Add Patient
          </button>
        }
      />

      {/* Generated Links section */}
      <div className="card !p-0 overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 px-5 py-4 border-b border-slate-100">
          <h2 className="text-sm font-bold text-slate-700 flex-1">Generated Links</h2>
          <div className="flex items-center gap-2 flex-wrap">
            {/* Range filter */}
            <select
              className="input !py-1.5 !text-xs w-auto"
              value={filters.range}
              onChange={e => setFilters(f => ({ ...f, range: e.target.value }))}
            >
              {RANGE_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            {/* Department */}
            <select
              className="input !py-1.5 !text-xs w-auto"
              value={filters.department_id}
              onChange={e => setFilters(f => ({ ...f, department_id: e.target.value }))}
            >
              <option value="">All Departments</option>
              {config.departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
            {/* Category */}
            <select
              className="input !py-1.5 !text-xs w-auto"
              value={filters.category_id}
              onChange={e => setFilters(f => ({ ...f, category_id: e.target.value }))}
            >
              <option value="">All Categories</option>
              {config.categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <button onClick={fetchPatients} className="btn-secondary !py-1.5 !px-3">
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Search */}
        <div className="px-5 py-3 border-b border-slate-50">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              className="input !pl-9 !py-2 !text-sm"
              placeholder="Search patient name or UHID..."
              value={filters.search}
              onChange={e => setFilters(f => ({ ...f, search: e.target.value }))}
            />
          </div>
        </div>

        {listError && (
          <div className="p-4"><ErrorAlert message={listError} onRetry={fetchPatients} /></div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-50 border-b border-slate-100">
              <tr>
                {['Patient', 'UHID', 'Department', 'Category', 'Location', 'Admission', 'Discharge', 'Status', 'Actions'].map(h => (
                  <th key={h} className="table-header whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {listLoading ? (
                [...Array(5)].map((_, i) => (
                  <tr key={i} className="border-b border-slate-50">
                    {[...Array(9)].map((_, j) => (
                      <td key={j} className="px-4 py-3.5">
                        <div className="skeleton h-3 w-full" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : patients.length === 0 ? (
                <tr>
                  <td colSpan={9} className="text-center py-12 text-slate-400 text-sm">
                    No patients found. Add your first patient.
                  </td>
                </tr>
              ) : patients.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="table-cell">
                    <div>
                      <p className="font-semibold text-slate-800 whitespace-nowrap">{p.patient_name}</p>
                      <p className="text-xs text-slate-400">{p.doctor}</p>
                    </div>
                  </td>
                  <td className="table-cell font-mono text-xs">{p.uhid}</td>
                  <td className="table-cell whitespace-nowrap">{p.department || '—'}</td>
                  <td className="table-cell whitespace-nowrap">{p.category || '—'}</td>
                  <td className="table-cell whitespace-nowrap">{p.location || '—'}</td>
                  <td className="table-cell whitespace-nowrap text-xs">{toISTDate(p.admission_date)}</td>
                  <td className="table-cell whitespace-nowrap text-xs">{toISTDate(p.discharge_date)}</td>
                  <td className="table-cell">
                    <StatusBadge status={p.feedback_status} />
                  </td>
                  <td className="table-cell">
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleCopy(p.feedback_link, p.patient_name)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-teal-600 hover:bg-teal-50 transition-colors"
                        title="Copy link"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleWhatsApp(p.feedback_link, p.patient_name)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 transition-colors"
                        title="Share on WhatsApp"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="border-t border-slate-100">
          <Pagination page={page} totalPages={totalPages} onPage={setPage} />
        </div>
      </div>

      {/* Add Patient Modal */}
      <Modal open={showForm} onClose={resetForm} title="Add New Patient" size="lg">
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {configLoading ? (
            <div className="flex items-center justify-center py-8"><Spinner /></div>
          ) : (
            <>
              {/* Basic Details */}
              <section>
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3 pb-2 border-b border-slate-100">Basic Details</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="label">Patient Name *</label>
                    <input name="patient_name" value={form.patient_name} onChange={handleFormChange} className="input" placeholder="Full name" required />
                  </div>
                  <div>
                    <label className="label">UHID / IP Number</label>
                    <input name="uhid" value={form.uhid} onChange={handleFormChange} className="input" placeholder="e.g. 2024/001" />
                  </div>
                  <div>
                    <label className="label">Doctor Name</label>
                    <input name="doctor" value={form.doctor} onChange={handleFormChange} className="input" placeholder="Attending doctor" />
                  </div>
                  <div>
                    <label className="label">Mobile Number *</label>
                    <input name="mobile" value={form.mobile} onChange={handleFormChange} className="input" placeholder="+91 9876543210" required />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="label">Email (Optional)</label>
                    <input name="email" type="email" value={form.email} onChange={handleFormChange} className="input" placeholder="patient@email.com" />
                  </div>
                </div>
              </section>

              {/* Visit Type */}
              <section>
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3 pb-2 border-b border-slate-100">Visit Type</h3>
                <Select
                  label="Visit Type *"
                  name="visit_type_id"
                  value={form.visit_type_id}
                  onChange={handleFormChange}
                  options={config.visit_types.map(v => ({ value: v.id, label: v.name }))}
                  placeholder="Select visit type"
                  required
                />
                {selectedVisitType && (
                  <p className="text-xs text-teal-600 mt-1.5">
                    → This patient will receive the <strong>{selectedVisitType.form_name || 'assigned'}</strong> feedback form
                  </p>
                )}
              </section>

              {/* Admission Details — conditional */}
              <section>
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3 pb-2 border-b border-slate-100">Admission Details</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {isIPD ? (
                    <>
                      <div>
                        <label className="label">Admission Date *</label>
                        <input name="admission_date" type="date" value={form.admission_date} onChange={handleFormChange} className="input" required />
                      </div>
                      <div>
                        <label className="label">Discharge Date</label>
                        <input name="discharge_date" type="date" value={form.discharge_date} onChange={handleFormChange} className="input" />
                      </div>
                    </>
                  ) : (
                    <div>
                      <label className="label">Date of Visit</label>
                      <input name="admission_date" type="date" value={form.admission_date} onChange={handleFormChange} className="input" />
                    </div>
                  )}
                </div>
              </section>

              {/* Classification */}
              <section>
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3 pb-2 border-b border-slate-100">Classification</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <Select
                    label="Category"
                    name="category_id"
                    value={form.category_id}
                    onChange={handleFormChange}
                    options={config.categories.map(c => ({ value: c.id, label: c.name }))}
                    placeholder="Select category"
                  />
                  <Select
                    label="Department"
                    name="department_id"
                    value={form.department_id}
                    onChange={handleFormChange}
                    options={config.departments.map(d => ({ value: d.id, label: d.name }))}
                    placeholder="Select department"
                  />
                  <Select
                    label="Patient Location"
                    name="location_id"
                    value={form.location_id}
                    onChange={handleFormChange}
                    options={config.locations.map(l => ({ value: l.id, label: l.name }))}
                    placeholder="Select location"
                  />
                </div>
              </section>

              <div className="flex gap-3 pt-2">
                <button type="button" onClick={resetForm} className="btn-secondary flex-1 justify-center">Cancel</button>
                <button type="submit" disabled={submitting} className="btn-primary flex-1 justify-center">
                  {submitting ? <><Loader2 className="w-4 h-4 animate-spin" /> Generating...</> : <><Link2 className="w-4 h-4" /> Generate Patient Link</>}
                </button>
              </div>
            </>
          )}
        </form>
      </Modal>

      {/* Generated Link Modal */}
      <Modal open={!!generatedLink} onClose={() => setGeneratedLink(null)} title="Patient Link Generated" size="sm">
        {generatedLink && (
          <div className="p-6 space-y-4">
            <div className="text-center mb-2">
              <div className="w-12 h-12 rounded-full bg-emerald-50 flex items-center justify-center mx-auto mb-3">
                <Link2 className="w-6 h-6 text-emerald-600" />
              </div>
              <p className="text-sm font-semibold text-slate-700">Link for <strong>{generatedLink.patient_name}</strong></p>
            </div>
            <div className="flex items-center gap-2 p-3 bg-slate-50 rounded-xl border border-slate-100">
              <p className="flex-1 text-xs text-slate-600 font-mono break-all">{generatedLink.feedback_link}</p>
            </div>
            <div className="flex gap-3">
              <button
                className="btn-secondary flex-1 justify-center"
                onClick={() => handleCopy(generatedLink.feedback_link, generatedLink.patient_name)}
              >
                <Copy className="w-4 h-4" /> Copy Link
              </button>
              <button
                className="btn-primary flex-1 justify-center !bg-emerald-600 hover:!bg-emerald-700"
                onClick={() => handleWhatsApp(generatedLink.feedback_link, generatedLink.patient_name)}
              >
                <MessageCircle className="w-4 h-4" /> WhatsApp
              </button>
            </div>
            <button className="w-full text-center text-xs text-slate-400 hover:text-slate-600" onClick={() => setGeneratedLink(null)}>
              Close
            </button>
          </div>
        )}
      </Modal>
    </div>
  )
}

function StatusBadge({ status }) {
  const map = {
    submitted: 'badge-success',
    pending: 'badge-warning',
    not_submitted: 'badge-danger',
    opened: 'badge-info',
  }
  const labels = {
    submitted: 'Submitted',
    pending: 'Pending',
    not_submitted: 'Not Submitted',
    opened: 'Opened',
  }
  return (
    <span className={map[status] || 'badge-neutral'}>
      {labels[status] || status || 'Unknown'}
    </span>
  )
}
