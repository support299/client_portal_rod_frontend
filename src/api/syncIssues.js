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

// For an open broker mismatch: link the borrower to the broker GHL names, replacing their current one.
export async function switchBroker(id) {
  return apiRequest(`/api/loans/sync-issues/${id}/switch-broker/`, { method: 'POST' })
}

export function confirmSwitchBroker({ borrower, current_broker: current, new_broker_email: next }) {
  return window.confirm(
    `Switch ${borrower}'s broker from ${current} to ${next}?\n\n` +
      `${current} will lose access to all of ${borrower}'s loans, documents and chats, and ${next} will get it. ` +
      `A broker login is created for ${next} if there isn't one.`,
  )
}
