
import { useEffect, useState } from 'react'
import { getPatients } from '../api.js'

function normalizePatient(record) {
  const name = record.name?.[0]

  return {
    id: record.id || record.Id,

    name: name?.text ||
      [
        ...(name?.given || []),
        name?.family
      ].filter(Boolean).join(' ') ||
      [record.FIRST, record.LAST]
        .filter(Boolean).join(' ') ||
      'Unknown patient'
  }
}

export default function PatientSelector({ onSelect }) {
  const [patients, setPatients] = useState([])
  const [selected, setSelected] = useState('')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [offset, setOffset] = useState(0)
  const [total, setTotal] = useState(0)

  const pageSize = 500

  useEffect(() => {
    let active = true

    setLoading(true)
    setError('')

    getPatients(offset, pageSize)
      .then(data => {
        if (!active) return

        const records = data.resourceType === 'Bundle'
          ? (data.entry || [])
            .map(entry => entry.resource)
            .filter(resource =>
              resource?.resourceType === 'Patient'
            )
          : Array.isArray(data)
            ? data
            : data.patients || []

        setPatients(
          records.map(normalizePatient)
            .filter(patient => patient.id)
        )

        setTotal(data.total ?? records.length)
      })
      .catch(error => {
        if (!active) return

        setPatients([])
        setError(error.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [offset])

  const filtered = patients.filter(patient =>
    patient.name.toLowerCase().includes(
      search.toLowerCase()
    ) ||
    patient.id.toLowerCase().includes(
      search.toLowerCase()
    )
  )

  return (
    <section className="patient-selector">

      <h2>Synthea Patient Registry</h2>

      <p>{total.toLocaleString()} patients available</p>

      <input
        type="search"
        placeholder="Search current page by name or ID..."
        value={search}
        onChange={event => setSearch(event.target.value)}
        style={{ width: '100%', padding: '10px' }}
      />

      <select
        value={selected}
        disabled={loading}
        onChange={event => {
          const id = event.target.value

          setSelected(id)

          if (id) onSelect(id)
        }}
        style={{
          width: '100%',
          padding: '10px',
          marginTop: '10px'
        }}
      >
        <option value="">
          Select a Synthea patient
        </option>

        {filtered.map(patient => (
          <option
            key={patient.id}
            value={patient.id}
          >
            {patient.name}
          </option>
        ))}
      </select>

      {loading && <p>Loading patients...</p>}

      {error && (
        <p role="alert" style={{ color: 'red' }}>
          Unable to load patients: {error}
        </p>
      )}

      {!loading && !error && filtered.length === 0 && (
        <p>No matching patients found.</p>
      )}

      <div style={{
        display: 'flex',
        gap: '10px',
        marginTop: '12px'
      }}>

        <button
          disabled={offset === 0 || loading}
          onClick={() => {
            setSelected('')
            setOffset(previous =>
              Math.max(0, previous - pageSize)
            )
          }}
        >
          Previous
        </button>

        <button
          disabled={offset + pageSize >= total || loading}
          onClick={() => {
            setSelected('')
            setOffset(previous => previous + pageSize)
          }}
        >
          Next
        </button>

      </div>

      <p>
        Page {Math.floor(offset / pageSize) + 1}
        {' of '}
        {Math.max(1, Math.ceil(total / pageSize))}
      </p>

    </section>
  )
}