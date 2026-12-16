import { apiRequest } from './client'

// Problems found while syncing GHL opportunities into loans (admins only).
// Each has kind, kind_label, opportunity_id, opportunity_name, loan, loan_number, message, resolved_at.

// params: status (open | resolved | all), q (search)
export async function fetchSyncIssues(params = {}) {
  const query = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null))
  return apiRequest(`/api/loans/sync-issues/?${query}`)
}

export async function resolveSyncIssue(id) {
  return apiRequest(`/api/loans/sync-issues/${id}/resolve/`, { method: 'POST' })
}
