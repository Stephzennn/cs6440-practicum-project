export default function PatientBanner({ patient, assessmentDate }) {
  const details = [
    patient.age != null && `${patient.age} years`,
    patient.sex,
    patient.dob && `DOB ${patient.dob}`,
    assessmentDate && `Assessment date ${assessmentDate}`,
  ].filter(Boolean)

  return (
    <section className="panel patient">
      <div className="patient-icon">✚</div>
      <div className="patient-main">
        <span className="eyebrow">{patient.id ? 'CURRENT PATIENT · SYNTHEA FHIR' : 'CURRENT PATIENT · SAMPLE RECORD'}</span>
        <h2>{patient.name || patient.id}</h2>
        <p>{details.join(' · ')}</p>
      </div>
      <div className="mrn">
        <small>{patient.id ? 'FHIR PATIENT ID' : 'MEDICAL RECORD NUMBER'}</small>
        <strong>{patient.id || patient.mrn}</strong>
      </div>
    </section>
  )
}
