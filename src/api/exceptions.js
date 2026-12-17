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

export async function fetchExceptions(loanId) {
  return apiRequest(`/api/loans/${loanId}/exceptions/`)
}

// payload: body
export async function createException(loanId, payload) {
  return apiRequest(`/api/loans/${loanId}/exceptions/`, { method: 'POST', body: JSON.stringify(payload) })
}

// payload: body and/or status; author or admin only
export async function updateException(loanId, id, payload) {
  return apiRequest(`/api/loans/${loanId}/exceptions/${id}/`, { method: 'PATCH', body: JSON.stringify(payload) })
}

// Author or admin only; the exception is hidden
export async function deleteException(loanId, id) {
  return apiRequest(`/api/loans/${loanId}/exceptions/${id}/`, { method: 'DELETE' })
}
