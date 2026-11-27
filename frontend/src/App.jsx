import { useEffect, useState } from 'react'
import { apiGet, apiPost } from './api.js'
import Header from './components/Header.jsx'
import PatientBanner from './components/PatientBanner.jsx'
import PatientPicker from './components/PatientPicker.jsx'
import InputsPanel from './components/InputsPanel.jsx'
import RiskResults from './components/RiskResults.jsx'
import CounterfactualPanel from './components/CounterfactualPanel.jsx'
import { patient, inputs, models } from './sampleData.js'

const statusLabels = {
  idle: 'Pending',
  loading: 'Running',
  done: 'Complete',
  error: 'Error',
}

export default function App() {
  const [health, setHealth] = useState(null)
  const [selection, setSelection] = useState({ id: '', record: null, status: 'idle' })
  const [form, setForm] = useState({})
  const [results, setResults] = useState({})
  const [status, setStatus] = useState('idle')
  const { id: patientId, record: importedRecord, status: patientStatus } = selection

  useEffect(() => {
    apiGet('/health').then(setHealth).catch(() => setHealth(null))
  }, [])

  useEffect(() => {
    if (!patientId) return
    const controller = new AbortController()
    const { signal } = controller
    apiGet(`/patients/${encodeURIComponent(patientId)}/risk-inputs`, { signal })
      .then(record => {
        if (signal.aborted) return
        setSelection(current => current.id === patientId
          ? { id: patientId, record, status: 'ready' }
          : current)
      })
      .catch(() => {
        if (signal.aborted) return
        setSelection(current => current.id === patientId ? { ...current, status: 'error' } : current)
      })
    return () => controller.abort()
  }, [patientId])

  const activePatient = patientId ? importedRecord?.patient : patient
  const loadedInputs = importedRecord
    ? inputs.map(row => ({
      ...row,
      value: importedRecord.inputs[row.key] ?? null,
      date: importedRecord.measurements[row.key]?.date,
    }))
    : inputs
  const effectiveSex = form.sex || activePatient?.sex
  const applicableInputs = loadedInputs.filter(row => !row.forSex || row.forSex === effectiveSex)

  function selectPatient(id) {
    if (id === patientId) return
    setSelection({ id, record: null, status: id ? 'loading' : 'idle' })
    setForm({})
    setResults({})
    setStatus('idle')
  }

  function updateField(key, value) {
    setForm(previous => ({ ...previous, [key]: value }))
    setResults({})
    setStatus('idle')
  }

  async function calculate() {
    const body = Object.fromEntries(applicableInputs.map(row => {
      const value = form[row.key] || row.value
      if (value == null || value === '') return [row.key, null]
      return [row.key, row.options ? value : Number(value)]
    }))

    setStatus('loading')
    setResults({})
    try {
      const response = await apiPost('/risk', body)
      setResults(response)
      setStatus('done')
    } catch {
      setStatus('error')
    }
  }

  const hasUnavailableResult = status === 'done' && models.some(
    model => !model.needs && results[model.id]?.value == null,
  )

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-icon">✚</span>
          <div>Diabetes<span>Care</span><small>CLINICAL PLATFORM</small></div>
        </div>
        <div className="nav-label">WORKSPACE</div>
        <nav>
          <a href="#overview" className="nav-active">▦ <span>Overview</span></a>
          <a href="#inputs">▤ <span>Clinical inputs</span></a>
          <a href="#results">◈ <span>Risk models</span></a>
          <a href="#scenario">◇ <span>Scenario explorer</span></a>
        </nav>
        <div className="sidebar-foot">
          <strong>Practitioner workspace</strong>
          <small>Single-patient risk assessment</small>
        </div>
      </aside>
      <div className="workspace">
        <div className="topbar">
          <span>Clinical dashboard <span className="crumb">/ Practitioner view</span></span>
          <span className="topbar-user">✚ &nbsp; Practitioner</span>
        </div>
        <main id="overview">
          <Header connected={Boolean(health)} />
          <PatientPicker selectedId={patientId} onSelect={selectPatient} disabled={status === 'loading'} />
          {patientStatus === 'loading' && <p role="status">Loading patient record…</p>}
          {patientStatus === 'error' && (
            <p className="error" role="alert">Could not load the patient record. Choose another record or the demo patient.</p>
          )}
          {activePatient && (
            <>
              <PatientBanner patient={activePatient} assessmentDate={importedRecord?.assessment_date} />
              <div className="stats">
                <div>
                  <small>AGE</small>
                  <strong>{activePatient.age ?? '—'} {activePatient.age != null && <em>years</em>}</strong>
                </div>
                <div><small>BMI</small><strong>{loadedInputs.find(row => row.key === 'bmi')?.value ?? '—'}</strong></div>
                <div><small>HbA1c</small><strong>{loadedInputs.find(row => row.key === 'hba1c')?.value ?? 'Not available'}</strong></div>
                <div>
                  <small>RISK CALCULATION</small>
                  <strong className="status-text" role="status">
                    {hasUnavailableResult ? 'Check results' : statusLabels[status]}
                  </strong>
                </div>
              </div>
              <div className="dashboard-grid">
                <InputsPanel
                  inputs={applicableInputs}
                  form={form}
                  onChange={updateField}
                  onCalculate={calculate}
                  status={status}
                  fromFhir={Boolean(importedRecord)}
                />
                <RiskResults models={models} results={results} status={status} />
              </div>
            </>
          )}
          <CounterfactualPanel />
          <footer>DiabetesCare · Demonstration practitioner interface · Synthetic patient records</footer>
        </main>
      </div>
    </div>
  )
}
