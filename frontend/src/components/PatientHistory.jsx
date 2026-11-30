import { useState } from 'react'

export default function PatientHistory({ data }) {
  const [expanded, setExpanded] = useState(null)

  if (!data) return null

  const resources = data.resourceType === 'Bundle'
    ? (data.entry || [])
      .map(entry => entry.resource)
      .filter(Boolean)
    : Array.isArray(data)
      ? data
      : Object.values(data)
        .filter(Array.isArray)
        .flat()

  const grouped = {}

  resources.forEach(resource => {
    const type = resource.resourceType || 'Other'

    if (!grouped[type]) {
      grouped[type] = []
    }

    grouped[type].push(resource)
  })

  return (
    <section id="history" className="panel patient-history">
      <h2>Electronic Health Records</h2>

      <p>Total FHIR resources: {resources.length}</p>

      {Object.entries(grouped)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([type, records]) => (
          <div key={type} className="record-card">

            <button
              className="record-button"
              onClick={() =>
                setExpanded(expanded === type ? null : type)
              }
            >
              {type} ({records.length})
              {expanded === type ? ' −' : ' +'}
            </button>

            {expanded === type && (
              <div className="record-content">
                {records.map((record, index) => (
                  <details key={record.id || index}>
                    <summary>
                      {record.code?.text ||
                        record.code?.coding?.[0]?.display ||
                        record.medicationCodeableConcept?.text ||
                        record.resourceType}
                      {' — '}
                      {record.effectiveDateTime ||
                        record.recordedDate ||
                        record.authoredOn ||
                        record.id ||
                        ''}
                    </summary>

                    <pre>
                      {JSON.stringify(record, null, 2)}
                    </pre>
                  </details>
                ))}
              </div>
            )}

          </div>
        ))}
    </section>
  )
}