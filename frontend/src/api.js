const API_BASE = (
  import.meta.env.VITE_API_URL || ''
).replace(/\/+$/, '')

export async function apiGet(path) {
  const res = await fetch(`${API_BASE}/api${path}`)

  if (!res.ok) {
    throw new Error(`${res.status} ${res.statusText}`)
  }

  return res.json()
}

export async function apiPost(path, body) {
  const res = await fetch(`${API_BASE}/api${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  })

  if (!res.ok) {
    throw new Error(`${res.status} ${res.statusText}`)
  }

  return res.json()
}

export const getPatients = (offset = 0, limit = 50) =>
  apiGet(`/patients?offset=${offset}&limit=${limit}`)

export const getPatientDetails = (patientId) =>
  apiGet(`/patients/${encodeURIComponent(patientId)}`)

export const getTables = () =>
  apiGet('/tables')

export const getTableData = (table, offset = 0, limit = 50) =>
  apiGet(
    `/tables/${encodeURIComponent(table)}?offset=${offset}&limit=${limit}`
  )