import { useState, useEffect, useCallback } from 'react'
import { formsAPI, configAPI } from '../api/services'
import { PageHeader, Modal, ErrorAlert, ConfirmDialog, Spinner } from '../components/common'
import toast from 'react-hot-toast'
import {
  Plus, Pencil, Trash2, FileText, GripVertical,
  ToggleLeft, Type, Star, List, Loader2,
  ChevronDown, ChevronUp, PlusCircle, X
} from 'lucide-react'

const QUESTION_TYPES = [
  { value: 'rating', label: 'Star Rating (1–5)', icon: Star },
  { value: 'text', label: 'Text / Comment', icon: Type },
  { value: 'yesno', label: 'Yes / No', icon: ToggleLeft },
  { value: 'dropdown', label: 'Dropdown', icon: List },
]

const newQuestion = () => ({
  id: Date.now() + Math.random(),
  text: '',
  type: 'rating',
  required: true,
  options: [],
})

const newSection = () => ({
  id: Date.now() + Math.random(),
  title: 'New Section',
  questions: [newQuestion()],
})

export default function FormsPage() {
  const [forms, setForms] = useState([])
  const [visitTypes, setVisitTypes] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const [showEditor, setShowEditor] = useState(false)
  const [editingForm, setEditingForm] = useState(null) // null = new
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [saving, setSaving] = useState(false)

  // Editor state
  const [formName, setFormName] = useState('')
  const [formVisitTypeId, setFormVisitTypeId] = useState('')
  const [sections, setSections] = useState([newSection()])

  const fetchData = async () => {
    setLoading(true)
    setError(null)
    try {
      const [fRes, cRes] = await Promise.all([formsAPI.getAll(), configAPI.getAll()])
      setForms(fRes.data.forms || [])
      setVisitTypes(cRes.data.visit_types || [])
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load forms')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchData() }, [])

  const openNew = () => {
    setEditingForm(null)
    setFormName('')
    setFormVisitTypeId('')
    setSections([newSection()])
    setShowEditor(true)
  }

  const openEdit = (form) => {
    setEditingForm(form)
    setFormName(form.name)
    setFormVisitTypeId(form.visit_type_id)
    setSections(form.sections?.length ? form.sections : [newSection()])
    setShowEditor(true)
  }

  const handleSave = async () => {
    if (!formName.trim()) { toast.error('Form name is required'); return }
    if (!formVisitTypeId) { toast.error('Please assign a visit type'); return }
    setSaving(true)
    try {
      const payload = { name: formName, visit_type_id: formVisitTypeId, sections }
      if (editingForm) {
        await formsAPI.update(editingForm.id, payload)
        toast.success('Form updated')
      } else {
        await formsAPI.create(payload)
        toast.success('Form created')
      }
      setShowEditor(false)
      fetchData()
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to save form')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    try {
      await formsAPI.delete(deleteTarget.id)
      toast.success('Form deleted')
      setDeleteTarget(null)
      fetchData()
    } catch {
      toast.error('Failed to delete form')
    }
  }

  // Section helpers
  const addSection = () => setSections(s => [...s, newSection()])
  const updateSection = (i, key, val) => setSections(s => s.map((sec, idx) => idx === i ? { ...sec, [key]: val } : sec))
  const removeSection = (i) => setSections(s => s.filter((_, idx) => idx !== i))

  // Question helpers
  const addQuestion = (si) => setSections(s => s.map((sec, idx) => idx === si ? { ...sec, questions: [...sec.questions, newQuestion()] } : sec))
  const updateQuestion = (si, qi, key, val) => setSections(s => s.map((sec, idx) => idx === si ? {
    ...sec,
    questions: sec.questions.map((q, qidx) => qidx === qi ? { ...q, [key]: val } : q)
  } : sec))
  const removeQuestion = (si, qi) => setSections(s => s.map((sec, idx) => idx === si ? {
    ...sec, questions: sec.questions.filter((_, qidx) => qidx !== qi)
  } : sec))

  return (
    <div className="space-y-6">
      <PageHeader
        title="Feedback Forms"
        subtitle="Create and manage forms per visit type"
        action={
          <button className="btn-primary" onClick={openNew}>
            <Plus className="w-4 h-4" /> Create Form
          </button>
        }
      />

      {error && <ErrorAlert message={error} onRetry={fetchData} />}

      {loading ? (
        <div className="flex justify-center py-12"><Spinner /></div>
      ) : forms.length === 0 ? (
        <div className="card text-center py-16">
          <FileText className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-500 font-medium">No feedback forms yet</p>
          <p className="text-sm text-slate-400 mb-4">Create your first form and assign it to a visit type</p>
          <button className="btn-primary mx-auto" onClick={openNew}><Plus className="w-4 h-4" /> Create Form</button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {forms.map(f => {
            const vt = visitTypes.find(v => v.id === f.visit_type_id)
            const questionCount = f.sections?.reduce((acc, s) => acc + (s.questions?.length || 0), 0) || 0
            return (
              <div key={f.id} className="card hover:shadow-card-hover transition-shadow duration-200">
                <div className="flex items-start gap-3 mb-3">
                  <div className="w-10 h-10 rounded-xl bg-teal-50 flex items-center justify-center flex-shrink-0">
                    <FileText className="w-5 h-5 text-teal-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-slate-800 truncate">{f.name}</p>
                    {vt && (
                      <span className="badge-info text-xs">{vt.name}</span>
                    )}
                  </div>
                </div>
                <p className="text-xs text-slate-400 mb-4">
                  {f.sections?.length || 0} section{f.sections?.length !== 1 ? 's' : ''} · {questionCount} question{questionCount !== 1 ? 's' : ''}
                </p>
                <div className="flex gap-2">
                  <button className="btn-secondary flex-1 justify-center !py-2 !text-xs" onClick={() => openEdit(f)}>
                    <Pencil className="w-3.5 h-3.5" /> Edit
                  </button>
                  <button
                    className="p-2 rounded-xl text-slate-400 hover:text-red-500 hover:bg-red-50 border border-slate-200 transition-colors"
                    onClick={() => setDeleteTarget(f)}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Form Editor Modal */}
      <Modal open={showEditor} onClose={() => setShowEditor(false)} title={editingForm ? 'Edit Form' : 'Create Feedback Form'} size="xl">
        <div className="p-6 space-y-5">
          {/* Form meta */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Form Name *</label>
              <input className="input" value={formName} onChange={e => setFormName(e.target.value)} placeholder="e.g. IPD Admission Feedback" />
            </div>
            <div>
              <label className="label">Assign Visit Type *</label>
              <select className="input" value={formVisitTypeId} onChange={e => setFormVisitTypeId(e.target.value)}>
                <option value="">Select visit type</option>
                {visitTypes.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
              </select>
            </div>
          </div>

          {/* Sections */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-700">Sections & Questions</h3>
              <button className="btn-secondary !py-1.5 !px-3 !text-xs" onClick={addSection}>
                <PlusCircle className="w-3.5 h-3.5" /> Add Section
              </button>
            </div>

            {sections.map((section, si) => (
              <div key={section.id} className="border border-slate-200 rounded-xl overflow-hidden">
                {/* Section header */}
                <div className="flex items-center gap-3 px-4 py-3 bg-slate-50 border-b border-slate-100">
                  <GripVertical className="w-4 h-4 text-slate-300" />
                  <input
                    className="flex-1 text-sm font-semibold text-slate-700 bg-transparent border-none outline-none placeholder:text-slate-400"
                    value={section.title}
                    onChange={e => updateSection(si, 'title', e.target.value)}
                    placeholder="Section title"
                  />
                  {sections.length > 1 && (
                    <button onClick={() => removeSection(si)} className="text-slate-400 hover:text-red-500 transition-colors">
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* Questions */}
                <div className="p-4 space-y-3">
                  {section.questions.map((q, qi) => (
                    <QuestionEditor
                      key={q.id}
                      question={q}
                      onUpdate={(key, val) => updateQuestion(si, qi, key, val)}
                      onRemove={() => removeQuestion(si, qi)}
                      canRemove={section.questions.length > 1}
                    />
                  ))}
                  <button
                    className="w-full py-2 border-2 border-dashed border-slate-200 rounded-xl text-xs font-semibold text-slate-400 hover:border-teal-300 hover:text-teal-600 transition-colors flex items-center justify-center gap-2"
                    onClick={() => addQuestion(si)}
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Question
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-2 border-t border-slate-100">
            <button className="btn-secondary flex-1 justify-center" onClick={() => setShowEditor(false)}>Cancel</button>
            <button className="btn-primary flex-1 justify-center" onClick={handleSave} disabled={saving}>
              {saving ? <><Loader2 className="w-4 h-4 animate-spin" /> Saving...</> : 'Save Form'}
            </button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Form"
        message={`Are you sure you want to delete "${deleteTarget?.name}"? This action cannot be undone.`}
        confirmLabel="Delete"
        danger
      />
    </div>
  )
}

function QuestionEditor({ question, onUpdate, onRemove, canRemove }) {
  return (
    <div className="p-3 bg-white rounded-xl border border-slate-100 space-y-2.5">
      <div className="flex items-start gap-2">
        <input
          className="flex-1 text-sm text-slate-700 border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-teal-400 focus:border-transparent"
          value={question.text}
          onChange={e => onUpdate('text', e.target.value)}
          placeholder="Question text..."
        />
        {canRemove && (
          <button onClick={onRemove} className="p-2 text-slate-300 hover:text-red-400 transition-colors flex-shrink-0">
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
      <div className="flex items-center gap-3 flex-wrap">
        <select
          className="text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-600 focus:outline-none focus:ring-2 focus:ring-teal-400 bg-white"
          value={question.type}
          onChange={e => onUpdate('type', e.target.value)}
        >
          {QUESTION_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select>
        <label className="flex items-center gap-1.5 text-xs text-slate-500 cursor-pointer">
          <input
            type="checkbox"
            checked={question.required}
            onChange={e => onUpdate('required', e.target.checked)}
            className="rounded accent-teal-600"
          />
          Required
        </label>
      </div>
      {question.type === 'dropdown' && (
        <div>
          <p className="text-xs text-slate-400 mb-1">Options (comma-separated)</p>
          <input
            className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-600 focus:outline-none focus:ring-2 focus:ring-teal-400"
            value={question.options?.join(', ')}
            onChange={e => onUpdate('options', e.target.value.split(',').map(s => s.trim()).filter(Boolean))}
            placeholder="Option 1, Option 2, Option 3"
          />
        </div>
      )}
    </div>
  )
}
