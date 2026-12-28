import { apiRequest } from './client'

// Exceptions requested on a deal (issues, special requests): staff only, never shown to the borrower.
// Each has loan, loan_name, loan_number, body, status (pending | resolved), author and can_edit
// (author or admin).

// The saved email addresses that get all pending exceptions daily: [{ id, name, email }]
export async function fetchExceptionRecipients() {
  return apiRequest('/api/loans/exceptions/recipients/')
}

// payload: email, name; admins only
export async function createExceptionRecipient(payload) {
  return apiRequest('/api/loans/exceptions/recipients/', { method: 'POST', body: JSON.stringify(payload) })
}

// Admins only
export async function deleteExceptionRecipient(id) {
  return apiRequest(`/api/loans/exceptions/recipients/${id}/`, { method: 'DELETE' })
}

// Every exception on the loans the user can see (the Exceptions tab). params: q (search)
export async function fetchAllExceptions(params = {}) {
  const query = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null))
  return apiRequest(`/api/loans/exceptions/?${query}`)
}

// What still needs attention: { exceptions (pending), sync_issues (open; 0 for non-admins) }
export async function fetchExceptionCounts() {
  return apiRequest('/api/loans/exceptions/counts/')
}

// Tells the badges to reload their counts (see useCounts)
export const COUNTS_CHANGED = 'counts-changed'

export function notifyCountsChanged() {
  window.dispatchEvent(new Event(COUNTS_CHANGED))
}

// Waits for a request that changes a count, tells the badges, and returns its data
export async function withCountsChanged(request) {
  const data = await request
  notifyCountsChanged()
  return data
}

export async function fetchExceptions(loanId) {
  return apiRequest(`/api/loans/${loanId}/exceptions/`)
}

// payload: body
export async function createException(loanId, payload) {
  const data = await apiRequest(`/api/loans/${loanId}/exceptions/`, { method: 'POST', body: JSON.stringify(payload) })
  notifyCountsChanged()
  return data
}

// payload: body and/or status; author or admin only
export async function updateException(loanId, id, payload) {
  const data = await apiRequest(`/api/loans/${loanId}/exceptions/${id}/`, { method: 'PATCH', body: JSON.stringify(payload) })
  notifyCountsChanged()
  return data
}

// Author or admin only; the exception is hidden
export async function deleteException(loanId, id) {
  const data = await apiRequest(`/api/loans/${loanId}/exceptions/${id}/`, { method: 'DELETE' })
  notifyCountsChanged()
  return data
}
