import { useState } from 'react'
import RiskCard from './RiskCard.jsx'
import ModelSelector from './ModelSelector.jsx'
import CombinedEstimate from './CombinedEstimate.jsx'

export default function RiskResults({ models, results, status }) {
  const [selected, setSelected] = useState(['qdiabetes_b', 'framingham', 'ada'])
  const visibleModels = models.filter(model => selected.includes(model.id) && !model.needs)

  function toggle(id) {
    setSelected(previous => previous.includes(id)
      ? previous.filter(modelId => modelId !== id)
      : [...previous, id])
  }

  return (
    <section className="panel" id="results" aria-busy={status === 'loading'}>
      <div className="section-head">
        <div>
          <span className="eyebrow">02 / RISK MODELS</span>
          <h2>Risk Assessment Results</h2>
        </div>
        <span className="tag">{selected.length} selected</span>
      </div>
      <ModelSelector models={models} selected={selected} onToggle={toggle} />
      <div className="risk-grid">
        {visibleModels.map(model => (
          <RiskCard key={model.id} model={model} result={results[model.id]} status={status} />
        ))}
      </div>
      {selected.length === 0 && <p className="empty">Select a model to see its result.</p>}
      <CombinedEstimate />
      <p className="disclaimer">Clinical decision support only. Model applicability and input validity must be checked before use in patient care.</p>
    </section>
  )
}
