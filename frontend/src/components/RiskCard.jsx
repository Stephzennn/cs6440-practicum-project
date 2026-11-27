import RiskBadge from './RiskBadge.jsx'

export default function RiskCard({ model, result, status }) {
  const value = result?.value
  const error = result?.error || (status === 'done' && value == null
    ? 'No result was returned for this model.'
    : null)

  return (
    <article className="risk-card">
      <div className="risk-card-top">
        <span className="model-icon">◈</span>
        {value != null && result.level && <RiskBadge level={result.level} />}
      </div>
      <h3>{model.name}</h3>
      <div className="risk-number">{value ?? '—'}</div>
      <div className="risk-unit">{model.unit}</div>
      {error && <p className="error">{error}</p>}
    </article>
  )
}
