import { apiRequest } from './client'

// Resource Center items: Google Drive files / Docs shared with every borrower and broker.
// Each has title, description, category, url, kind, file_name, file_type (PDF, Word, XML,
// Google Doc, ...), open_url, preview_url (embeddable), download_url, position, is_active.

// params: active ('true' to skip inactive; borrowers only ever get active ones)
export async function fetchResources(params = {}) {
  const query = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null))
  return apiRequest(`/api/resources/?${query}`)
}

// payload: url, title (optional), description, category, position, is_active; admins only
export async function createResource(payload) {
  return apiRequest('/api/resources/', { method: 'POST', body: JSON.stringify(payload) })
}

// Admins only
export async function updateResource(id, payload) {
  return apiRequest(`/api/resources/${id}/`, { method: 'PATCH', body: JSON.stringify(payload) })
}

// Admins only
export async function deleteResource(id) {
  return apiRequest(`/api/resources/${id}/`, { method: 'DELETE' })
}
