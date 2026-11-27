export default function InputsPanel({ inputs, form, onChange, onCalculate, status }) {
  const isCalculating = status === 'loading'

  return (
    <section className="panel" id="inputs">
      <div className="section-head">
        <div>
          <span className="eyebrow">01 / CLINICAL DATA</span>
          <h2>Patient Inputs</h2>
          <p>Review imported sample values and override fields for calculation.</p>
        </div>
        <span className="tag">Sample data</span>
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
                  <td><span className="loaded">{row.value ?? 'Not available'}</span></td>
                  <td>
                    {row.options ? (
                      <select {...fieldProps}>
                        <option value="">{row.value == null ? 'Select an answer' : 'Use loaded value'}</option>
                        {row.options.map(value => <option key={value} value={value}>{value}</option>)}
                      </select>
                    ) : (
                      <input {...fieldProps} type="number" step="any" placeholder="Use loaded value" />
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <div className="panel-footer">
        <span>FHIR import is not enabled in the current API.</span>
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
