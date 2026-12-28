/** Red count pill, hidden at 0. `label` says what is counted, for the tooltip and screen readers. */
export default function CountBadge({ count, label, className = '' }) {
  if (!count) return null
  return (
    <span
      title={`${count} ${label}`}
      className={`inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-red-600 px-1.5 text-[11px] font-semibold tabular-nums text-white ${className}`}
    >
      <span aria-hidden="true">{count > 99 ? '99+' : count}</span>
      <span className="sr-only">{count} {label}</span>
    </span>
  )
}
