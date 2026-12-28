import { apiRequest } from './client'
import { withCountsChanged } from './exceptions'

export async function fetchAllLoans() {
  return apiRequest('/api/portal/admin/loans/')
}

export async function fetchOpportunityFilters() {
  return apiRequest('/api/crm/opportunities/filters/')
}

export async function fetchOpportunities(params = {}) {
  const query = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null))
  return apiRequest(`/api/crm/opportunities/?${query}`)
}

export async function fetchLoans(params = {}) {
  const query = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null))
  return apiRequest(`/api/loans/?${query}`)
}

function queryString(params) {
  return new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null))
}

// Webhook deliveries received from GHL (admin only; the list has no payload)
export async function fetchWebhookLogs(params = {}) {
  return apiRequest(`/api/crm/webhook/logs/?${queryString(params)}`)
}

export async function fetchWebhookLog(id) {
  return apiRequest(`/api/crm/webhook/logs/${id}/`)
}

// Calls we made to GHL (admin only; the list has no request/response bodies)
export async function fetchOutboundLogs(params = {}) {
  return apiRequest(`/api/crm/outbound-logs/?${queryString(params)}`)
}

export async function fetchOutboundLog(id) {
  return apiRequest(`/api/crm/outbound-logs/${id}/`)
}

export async function fetchLoan(id) {
  return apiRequest(`/api/loans/${id}/`)
}

// Everything the staff loan page shows in one call: loan, stages, draws, draw_summary,
// document_requests, documents, document_types and notes
export async function fetchLoanPage(id) {
  return apiRequest(`/api/loans/${id}/page/`)
}

// Emails the loan's borrower a link to set their password; only works while they have none
export async function inviteBorrower(loanId) {
  return apiRequest(`/api/loans/${loanId}/invite-borrower/`, { method: 'POST', body: '{}' })
}

// Review work waiting on staff: { open, done }. scope: 'mine' (loans you're an officer on) or
// 'all' (admins only)
export async function fetchTasks(scope = 'mine') {
  return apiRequest(`/api/loans/tasks/?scope=${scope}`)
}

// Waiting on you, for the sidebar badges: { tasks (open in fetchTasks('mine')), access_requests (yours to decide) }
export async function fetchTaskCounts() {
  return apiRequest('/api/loans/tasks/counts/')
}

// Manual staff to-dos; they show up in fetchTasks as type "manual"
export async function createStaffTask(payload) {
  return withCountsChanged(apiRequest('/api/loans/tasks/manual/', {
    method: 'POST',
    body: JSON.stringify(payload),
  }))
}

// payload may include completed: true/false to mark done or reopen
export async function updateStaffTask(id, payload) {
  return withCountsChanged(apiRequest(`/api/loans/tasks/manual/${id}/`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  }))
}

export async function deleteStaffTask(id) {
  return withCountsChanged(apiRequest(`/api/loans/tasks/manual/${id}/`, { method: 'DELETE' }))
}

// Every loan, seen or not, so staff can find one to ask access for. Rows carry has_access,
// access_level (officer / write / read / null) and pending_request (your open request's id)
export async function searchLoansForAccess(search, pageSize = 8) {
  return apiRequest(`/api/loans/search/?${queryString({ search, page_size: pageSize })}`)
}

// Access requests you asked for or may decide (admins: all). params: status, mine ('true')
export async function fetchAccessRequests(params = {}) {
  return apiRequest(`/api/loans/access-requests/?${queryString(params)}`)
}

// level: 'read' (default) or 'write'
export async function createAccessRequest({ loan, level = 'read', message = '' }) {
  return apiRequest('/api/loans/access-requests/', {
    method: 'POST',
    body: JSON.stringify({ loan, level, message }),
  })
}

// decision: 'approve' | 'deny'; level overrides the requested level when approving
export async function decideAccessRequest(id, decision, { level, note = '' } = {}) {
  return withCountsChanged(apiRequest(`/api/loans/access-requests/${id}/decide/`, {
    method: 'POST',
    body: JSON.stringify({ decision, note, ...(level ? { level } : {}) }),
  }))
}

// Change what an approved grant allows: 'read' or 'write'
export async function setAccessLevel(id, level) {
  return apiRequest(`/api/loans/access-requests/${id}/`, {
    method: 'PATCH',
    body: JSON.stringify({ level }),
  })
}

// Cancels a pending request (the requester) or revokes an approved grant (officers/admins)
export async function deleteAccessRequest(id, note = '') {
  return apiRequest(`/api/loans/access-requests/${id}/`, {
    method: 'DELETE',
    body: JSON.stringify({ note }),
  })
}

// Loan-based report KPIs: { total, by_stage, by_status, by_source, by_officer, draws }.
// Filters (all optional): start, end, officer, source, status, stage
export async function fetchLoanReport(params = {}) {
  return apiRequest(`/api/reports/loans/summary/?${queryString(params)}`)
}

// The same loans as a CSV Blob (openBlob saves it)
export async function exportLoanReport(params = {}) {
  return apiRequest(`/api/reports/loans/export/?${queryString(params)}`, { responseType: 'blob' })
}

// The loan pipeline's stages in order; a loan's status is one of these ids
export async function fetchLoanStages() {
  return apiRequest('/api/loans/stages/')
}

export async function updateLoan(id, payload) {
  return apiRequest(`/api/loans/${id}/`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
}

export async function updateOpportunity(opportunityId, payload) {
  return apiRequest(`/api/crm/opportunities/${encodeURIComponent(opportunityId)}/`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
}

export async function createLoanFromOpportunity(opportunityId) {
  return apiRequest('/api/loans/from-opportunity/', {
    method: 'POST',
    body: JSON.stringify({ opportunity_id: opportunityId }),
  })
}

export async function searchCrmUsers(search) {
  const params = new URLSearchParams({ search, page_size: '10' })
  return apiRequest(`/api/crm/users/?${params}`)
}

export async function fetchUsers(params = {}) {
  const query = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null))
  return apiRequest(`/api/auth/users/?${query}`)
}

// Turns a borrower into a broker. They keep their own loans and are linked to the clients that name them.
export async function makeBroker(id) {
  return apiRequest(`/api/auth/users/${id}/make-broker/`, { method: 'POST' })
}

export function confirmMakeBroker(name, brokerName) {
  return window.confirm(
    `Make ${name} a broker?\n\n` +
      `They keep their login and their own loans, and will see the loans, documents and chats of every client linked to them.` +
      (brokerName ? `\n\n${brokerName} is currently their broker and will lose access to their loans.` : ''),
  )
}

export async function createUser(payload) {
  return apiRequest('/api/auth/users/', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export async function updateUser(id, payload) {
  return apiRequest(`/api/auth/users/${id}/`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
}

export async function updateLoanStatus(opportunityId, status) {
  return apiRequest(`/api/portal/admin/loans/${encodeURIComponent(opportunityId)}/`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  })
}
