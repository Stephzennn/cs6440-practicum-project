
import { useEffect, useState, useRef } from 'react'

import {
  apiGet,
  apiPost,
  getPatientDetails
} from './api.js'

import Header from './components/Header.jsx'
import PatientBanner from './components/PatientBanner.jsx'
import InputsPanel from './components/InputsPanel.jsx'
import RiskResults from './components/RiskResults.jsx'
import CounterfactualPanel from './components/CounterfactualPanel.jsx'
import PatientSelector from './components/PatientSelector.jsx'
import PatientHistory from './components/PatientHistory.jsx'

import { inputs, models } from './sampleData.js'

const statusLabels = {
  idle: 'Pending',
  loading: 'Running',
  done: 'Complete',
  error: 'Error',
}

// Extract resources from FHIR JSON
function extractResources(data) {
  if (!data) return []

  if (data.resourceType === 'Bundle') {
    return (data.entry || [])
      .map(entry => entry.resource)
      .filter(Boolean)
  }

  if (Array.isArray(data)) {
    return data.filter(Boolean)
  }

  if (data.resourceType) {
    return [data]
  }

  return Object.values(data)
    .filter(Array.isArray)
    .flat()
    .filter(Boolean)
}

// Calculate patient age
function calculateAge(birthDate) {
  if (!birthDate) return null

  const birth = new Date(birthDate + 'T00:00:00')
  const today = new Date()

  if (Number.isNaN(birth.getTime())) return null

  let age = today.getFullYear() - birth.getFullYear()

  const month = today.getMonth() - birth.getMonth()

  if (
    month < 0 ||
    (month === 0 && today.getDate() < birth.getDate())
  ) {
    age--
  }

  return age >= 0 ? age : null
}

// Convert FHIR Patient into PatientBanner format
function normalizePatient(record) {
  const name = record.name?.find(
    item => item.use === 'official'
  ) || record.name?.[0]

  return {
    id: record.id,
    name: name?.text || [
      ...(name?.given || []),
      name?.family
    ].filter(Boolean).join(' ') || 'Unknown patient',

    age: calculateAge(record.birthDate),

    sex: record.gender === 'male'
      ? 'Male'
      : record.gender === 'female'
        ? 'Female'
        : '',

    dob: record.birthDate || 'Not available',

    mrn: record.identifier?.find(identifier =>
      identifier.type?.coding?.some(
        coding => coding.code === 'MR'
      )
    )?.value || record.id
  }
}

// Retrieve latest observation matching a LOINC code
function latestObservation(resources, code, units) {
  const matches = resources
    .filter(resource =>
      resource.resourceType === 'Observation' &&
      ['final', 'amended', 'corrected'].includes(
        resource.status
      )
    )
    .flatMap(resource => {
      const date = resource.effectiveDateTime ||
        resource.effectivePeriod?.end ||
        resource.effectivePeriod?.start ||
        resource.issued

      return [
        {
          code: resource.code,
          quantity: resource.valueQuantity,
          date
        },
        ...(resource.component || []).map(component => ({
          code: component.code,
          quantity: component.valueQuantity,
          date
        }))
      ]
    })
    .filter(item =>
      item.code?.coding?.some(coding =>
        coding.system === 'http://loinc.org' &&
        coding.code === code
      ) &&
      Number.isFinite(item.quantity?.value) &&
      units.includes(
        item.quantity?.code || item.quantity?.unit
      ) &&
      item.date &&
      Number.isFinite(Date.parse(item.date)) &&
      Date.parse(item.date) <= Date.now()
    )
    .sort((a, b) =>
      Date.parse(b.date) - Date.parse(a.date)
    )

  return matches[0]?.quantity?.value ?? ''
}

// Map FHIR observations to clinical inputs
function extractClinicalInputs(resources, patient) {
  return {
    age: patient.age ?? '',
    sex: patient.sex,

    bmi: latestObservation(
      resources, '39156-5', ['kg/m2', 'kg/m²']
    ),

    hba1c: latestObservation(
      resources, '4548-4', ['%']
    ),

    glucose: latestObservation(
      resources, '2339-0', ['mg/dL']
    ),

    systolic_bp: latestObservation(
      resources, '8480-6', ['mm[Hg]', 'mmHg']
    ),

    diastolic_bp: latestObservation(
      resources, '8462-4', ['mm[Hg]', 'mmHg']
    ),

    weight: latestObservation(
      resources, '29463-7', ['kg']
    ),

    height: latestObservation(
      resources, '8302-2', ['cm']
    ),

    cholesterol: latestObservation(
      resources, '2093-3', ['mg/dL']
    ),

    hdl: latestObservation(
      resources, '2085-9', ['mg/dL']
    ),

    ldl: latestObservation(
      resources, '2089-1', ['mg/dL']
    ),

    triglycerides: latestObservation(
      resources, '2571-8', ['mg/dL']
    ),
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState('overview')
  const [health, setHealth] = useState(null)

  const [patient, setPatient] = useState(null)
  const [patientData, setPatientData] = useState(null)
  const [patientLoading, setPatientLoading] = useState(false)
  const [patientError, setPatientError] = useState('')

  const [form, setForm] = useState({})
  const [results, setResults] = useState({})
  const [status, setStatus] = useState('idle')
  const [riskError, setRiskError] = useState('')

  const patientRequest = useRef(0)
  const riskRequest = useRef(0)

  useEffect(() => {
    apiGet('/health')
      .then(setHealth)
      .catch(() => setHealth(null))
  }, [])

  // Retrieve selected patient
  async function selectPatient(patientId) {
    const request = ++patientRequest.current
    ++riskRequest.current

    setPatientLoading(true)
    setPatientError('')
    setPatient(null)
    setPatientData(null)
    setForm({})
    setResults({})
    setRiskError('')
    setStatus('idle')

    try {
      const data = await getPatientDetails(patientId)

      if (request !== patientRequest.current) return

      const resources = extractResources(data)

      const record = resources.find(
        resource =>
          resource.resourceType === 'Patient' &&
          resource.id === patientId
      )

      if (!record) {
        throw new Error('Selected FHIR Patient resource not found')
      }

      const selectedPatient = normalizePatient(record)

      const clinicalInputs = extractClinicalInputs(
        resources,
        selectedPatient
      )

      setPatient(selectedPatient)
      setPatientData(data)
      setForm(clinicalInputs)

    } catch (error) {
      if (request === patientRequest.current) {
        setPatientError(error.message)
      }
    } finally {
      if (request === patientRequest.current) {
        setPatientLoading(false)
      }
    }
  }

  const effectiveSex = form.sex || patient?.sex

  const applicableInputs = inputs
    .filter(row =>
      !row.forSex || row.forSex === effectiveSex
    )
    .map(row => ({
      ...row,
      value: form[row.key] ?? ''
    }))

  function updateField(key, value) {
    ++riskRequest.current

    setForm(previous => ({
      ...previous,
      [key]: value
    }))

    setResults({})
    setRiskError('')
    setStatus('idle')
  }

  async function calculate() {
    if (!patient || patientLoading) return

    const request = ++riskRequest.current

    const body = Object.fromEntries(
      applicableInputs.map(row => {
        const value = form[row.key] ?? row.value

        if (value == null || value === '') {
          return [row.key, null]
        }

        if (row.options) {
          return [row.key, value]
        }

        const numericValue = Number(value)

        return [
          row.key,
          Number.isFinite(numericValue)
            ? numericValue
            : null
        ]
      })
    )

    setStatus('loading')
    setResults({})
    setRiskError('')

    try {
      const response = await apiPost('/risk', body)

      if (request !== riskRequest.current) return

      setResults(response)
      setStatus('done')

    } catch (error) {
      if (request !== riskRequest.current) return

      setRiskError(error.message)
      setStatus('error')
    }
  }

  const hasUnavailableResult =
    status === 'done' &&
    models.some(
      model =>
        !model.needs &&
        results[model.id]?.value == null
    )

  const resourceCount = extractResources(patientData).length

  return (
    <div className="app">

      <aside className="sidebar">

        <div className="brand">
          <span className="brand-icon">✚</span>
          <div>
            Diabetes<span>Care</span>
            <small>CLINICAL PLATFORM</small>
          </div>
        </div>

        <div className="nav-label">WORKSPACE</div>

        <nav>
          {[
            ['overview', '▦', 'Overview'],
            ['patients', '♙', 'Patient registry'],
            ['inputs', '▤', 'Clinical inputs'],
            ['results', '◈', 'Risk models'],
            ['history', '▤', 'Patient history'],
            ['scenario', '◇', 'Scenario explorer']
          ].map(([id, icon, label]) => (
            <a key={id} href={`#${id}`}
              className={activeTab === id ? 'nav-active' : ''}
              aria-current={activeTab === id ? 'page' : undefined}
              onClick={event => {
                event.preventDefault()
                setActiveTab(id)
                window.scrollTo(0, 0)
              }}>
              {icon} <span>{label}</span>
            </a>
          ))}
        </nav>

        <div className="sidebar-foot">
          <strong>Practitioner workspace</strong>
          <small>Synthea FHIR integration</small>
        </div>

      </aside>

      <div className="workspace">

        <div className="topbar">
          <span>
            Clinical dashboard
            <span className="crumb">
              / Practitioner view
            </span>
          </span>

          <span className="topbar-user">
            ✚ &nbsp; Practitioner
          </span>
        </div>

        <main id="overview">

          <Header connected={Boolean(health)} />

          {['overview', 'patients'].includes(activeTab) && (
          <section id="patients" className="panel" style={{ padding: 24, marginBottom: 24 }}> 

            <PatientSelector onSelect={selectPatient} />

            {patientLoading && (
              <p role="status">
                Loading Synthea patient records...
              </p>
            )}

            {patientError && (
              <p role="alert" style={{ color: 'red' }}>
                {patientError}
              </p>
            )}

          </section>
          )}

          {!patient && !patientLoading && (
            <section className="panel">
              <h2>Select a patient</h2>
              <p>
                Choose a patient from the registry to view
                demographics, clinical measurements,
                medical history and risk assessment.
              </p>
              <button className="primary" onClick={() => setActiveTab('patients')}>Open Patient Registry</button>
            </section>
          )}

          {patientLoading && !['overview', 'patients'].includes(activeTab) && <p role="status">Loading patient...</p>}
          {patientError && !['overview', 'patients'].includes(activeTab) && <p role="alert">{patientError}</p>}
          {patient && (
            <>
              <PatientBanner patient={patient} />

              {activeTab === 'overview' && (
              <div className="stats">

                <div>
                  <small>AGE</small>
                  <strong>
                    {patient.age ?? '—'} <em>years</em>
                  </strong>
                </div>

                <div>
                  <small>BMI</small>
                  <strong>
                    {form.bmi === '' || form.bmi == null
                      ? 'Not available'
                      : form.bmi}
                  </strong>
                </div>

                <div>
                  <small>HbA1c</small>
                  <strong>
                    {form.hba1c === '' || form.hba1c == null
                      ? 'Not available'
                      : `${form.hba1c}%`}
                  </strong>
                </div>

                <div>
                  <small>FHIR RESOURCES</small>
                  <strong>{resourceCount}</strong>
                </div>

                <div>
                  <small>RISK CALCULATION</small>
                  <strong className="status-text" role="status">
                    {hasUnavailableResult
                      ? 'Check results'
                      : statusLabels[status]}
                  </strong>
                </div>

              </div>

              )}

              {['overview', 'inputs', 'results'].includes(activeTab) && (
              <div className="dashboard-grid" style={activeTab === 'overview' ? undefined : { gridTemplateColumns: '1fr' }}> 

                {['overview', 'inputs'].includes(activeTab) && <InputsPanel
                  inputs={applicableInputs}
                  form={form}
                  onChange={updateField}
                  onCalculate={calculate}
                  status={status}
                />}

                {['overview', 'results'].includes(activeTab) && <RiskResults
                  models={models}
                  results={results}
                  status={status}
                />}

              </div>

              )}
              {activeTab === 'inputs' && <button className="secondary" onClick={() => setActiveTab('results')}>View risk results</button>}
              {riskError && (
                <p role="alert" style={{ color: 'red' }}>
                  Risk calculation failed: {riskError}
                </p>
              )}

              {['overview', 'history'].includes(activeTab) && <PatientHistory key={patient.id} data={patientData} />}

              {['overview', 'scenario'].includes(activeTab) && <CounterfactualPanel />}

            </>
          )}

          <footer>
            DiabetesCare · Practitioner interface ·
            Synthea FHIR synthetic patient data ·
            Research demonstration
          </footer>

        </main>

      </div>

    </div>
  )
}
