import { useEffect, useState } from 'react'
import { apiGet, apiPost } from './api.js'
import Header from './components/Header.jsx'
import PatientBanner from './components/PatientBanner.jsx'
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
  const [form, setForm] = useState({})
  const [results, setResults] = useState({})
  const [status, setStatus] = useState('idle')

  useEffect(() => {
    apiGet('/health').then(setHealth).catch(() => setHealth(null))
  }, [])

  const effectiveSex = form.sex || patient.sex
  const applicableInputs = inputs.filter(row => !row.forSex || row.forSex === effectiveSex)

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
          <PatientBanner patient={patient} />
          <div className="stats">
            <div><small>AGE</small><strong>{patient.age} <em>years</em></strong></div>
            <div><small>BMI · SAMPLE</small><strong>{inputs.find(row => row.key === 'bmi')?.value || '—'}</strong></div>
            <div><small>HbA1c · SAMPLE</small><strong>{inputs.find(row => row.key === 'hba1c')?.value || 'Not available'}</strong></div>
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
            />
            <RiskResults models={models} results={results} status={status} />
          </div>
          <CounterfactualPanel />
          <footer>DiabetesCare · Demonstration practitioner interface · Sample patient record</footer>
        </main>
      </div>
    </div>
  )
}
