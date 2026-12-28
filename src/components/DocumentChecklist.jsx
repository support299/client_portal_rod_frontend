import { useState } from 'react'
import { RequestItem } from './DocumentCenterSection'

// The documents the borrower still has to send, each with its upload button. With none left it's
// one line, and with none ever requested it's not shown; the Documents page has the full list.
export default function DocumentChecklist({ detail, userId, onChanged, onNavigate }) {
  const [error, setError] = useState('')
  const { loan, requests, needed, inReview, received } = detail
  if (requests.length === 0) return null

  const sent = [inReview.length && `${inReview.length} in review`, received.length && `${received.length} approved`]
    .filter(Boolean)
    .join(' · ')
  const openAll = (
    <button
      type="button"
      onClick={() => onNavigate('documents')}
      className="text-sm font-semibold text-emerald-700 hover:underline"
    >
      Open all documents
    </button>
  )

  if (needed.length === 0) {
    return (
      <section className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <div className="flex flex-wrap items-baseline gap-x-3">
          <h2 className="text-lg font-semibold text-slate-900">Documents</h2>
          <p className="text-sm tabular-nums text-slate-500">{sent}</p>
        </div>
        {openAll}
      </section>
    )
  }

  const onlyChanges = needed.every((r) => r.status !== 'requested')
  const count = onlyChanges ? `${needed.length} ${needed.length === 1 ? 'needs' : 'need'} changes` : `${needed.length} needed`

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="text-lg font-semibold text-slate-900">Documents</h2>
        <p className="text-sm font-medium tabular-nums text-amber-800">{count}</p>
      </div>

      {error && (
        <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}{' '}
          <button type="button" onClick={() => setError('')} className="font-semibold underline">
            Dismiss
          </button>
        </p>
      )}

      <ul className="divide-y divide-slate-100">
        {needed.map((request) => (
          <RequestItem
            key={request.id}
            loanId={loan.id}
            request={request}
            userId={userId}
            onChanged={onChanged}
            onError={setError}
            plain
          />
        ))}
      </ul>

      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-t border-slate-100 pt-4">
        <p className="text-sm tabular-nums text-slate-500">{sent}</p>
        {openAll}
      </div>
    </section>
  )
}
