import { useEffect, useState } from 'react'
import { apiGet } from '../api.js'

export default function PatientPicker({ selectedId, onSelect, disabled }) {
  const [patients, setPatients] = useState([])
  const [status, setStatus] = useState('loading')
  const [query, setQuery] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    apiGet('/patients', { signal })
      .then(({ patients }) => {
        if (signal.aborted) return
        setPatients(patients)
        setStatus('ready')
      })
      .catch(() => {
        if (!signal.aborted) setStatus('error')
      })
    return () => controller.abort()
  }, [])

  const terms = query.toLowerCase().trim().split(/\s+/)
  const matches = patients.filter(patient => {
    const searchText = `${patient.name} ${patient.id}`.toLowerCase()
    return terms.every(term => searchText.includes(term))
  })
  const selected = patients.find(patient => patient.id === selectedId)
  const options = selected && !matches.includes(selected) ? [selected, ...matches] : matches

  return (
    <section className="panel patient-picker" aria-label="Choose a patient record">
      <label>
        Search by name or FHIR patient ID
        <input
          type="search"
          value={query}
          onChange={event => setQuery(event.target.value)}
          disabled={disabled || !patients.length}
        />
      </label>
      <label>
        Patient record
        <select value={selectedId} onChange={event => onSelect(event.target.value)} disabled={disabled}>
          <option value="">Demo patient</option>
          {options.map(patient => (
            <option key={patient.id} value={patient.id}>
              {patient.name || patient.id}{patient.dob ? ` · DOB ${patient.dob}` : ''}
            </option>
          ))}
        </select>
      </label>
      {status === 'loading' && <p role="status">Loading FHIR patients…</p>}
      {status === 'error' && <p className="error" role="alert">Could not load the FHIR patient list.</p>}
      {status === 'ready' && !patients.length && <p role="status">No local FHIR patient records found.</p>}
      {patients.length > 0 && !matches.length && <p role="status">No matching FHIR patients.</p>}
    </section>
  )
}
