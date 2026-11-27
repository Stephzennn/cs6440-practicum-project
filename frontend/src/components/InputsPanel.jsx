export default function InputsPanel({ inputs, form, onChange, onCalculate, status, fromFhir }) {
  const isCalculating = status === 'loading'

  return (
    <section className="panel" id="inputs">
      <div className="section-head">
        <div>
          <span className="eyebrow">01 / CLINICAL DATA</span>
          <h2>Patient Inputs</h2>
          <p>Review loaded values and complete any missing inputs.</p>
        </div>
        <span className="tag">{fromFhir ? 'Synthea FHIR' : 'Sample data'}</span>
      </div>
      <div className="table-scroll">
        <table>
          <thead>
            <tr><th>Clinical field</th><th>Loaded value</th><th>Manual override</th></tr>
          </thead>
          <tbody>
            {inputs.map(row => {
              const id = 'input-' + row.key
              const fieldProps = {
                id,
                value: form[row.key] ?? '',
                disabled: isCalculating,
                onChange: event => onChange(row.key, event.target.value),
              }

              return (
                <tr key={row.key}>
                  <td><label htmlFor={id}>{row.label}</label></td>
                  <td>
                    <span className="loaded">{row.value ?? 'Not available'}</span>
                    {row.date && <small className="loaded-date">{row.date}</small>}
                  </td>
                  <td>
                    {row.options ? (
                      <select {...fieldProps}>
                        <option value="">{row.value == null ? 'Select an answer' : 'Use loaded value'}</option>
                        {row.options.map(value => <option key={value} value={value}>{value}</option>)}
                      </select>
                    ) : (
                      <input
                        {...fieldProps}
                        type="number"
                        step="any"
                        placeholder={row.value == null ? 'Enter value' : 'Use loaded value'}
                      />
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <div className="panel-footer">
        <span>{fromFhir ? 'Enter a documented fasting glucose result when missing.' : 'Using the demo patient record.'}</span>
        <button className="primary" disabled={isCalculating} onClick={onCalculate}>
          {isCalculating ? 'Calculating…' : 'Calculate risk →'}
        </button>
      </div>
      {status === 'error' && (
        <p className="error" role="alert">Risk calculation failed. Check the FastAPI server and /api/risk endpoint.</p>
      )}
    </section>
  )
}
