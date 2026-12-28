export default function AssignedOfficer({ officer = null, onMessage }) {
  const name = officer?.name ?? ''
  // The name falls back to an email address, which has no first name to use
  const firstName = name.includes('@') ? '' : name.split(' ')[0]

  return (
    <section>
      <h2 className="text-base font-semibold text-slate-900">Your loan officer</h2>

      {officer ? (
        <div className="mt-2 space-y-1 text-sm text-slate-600">
          <p className="break-words font-medium text-slate-900">{name}</p>
          {officer.phone && (
            <p>
              <a href={`tel:${officer.phone}`} className="tabular-nums hover:text-emerald-700 hover:underline">
                {officer.phone}
              </a>
            </p>
          )}
          {officer.email && officer.email !== name && (
            <p>
              <a href={`mailto:${officer.email}`} className="break-all hover:text-emerald-700 hover:underline">
                {officer.email}
              </a>
            </p>
          )}
        </div>
      ) : (
        <p className="mt-2 text-sm text-slate-600">
          We’ll assign a loan officer to your loan soon. Until then, you can message your loan team.
        </p>
      )}

      <button
        type="button"
        onClick={onMessage}
        className="mt-4 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100"
      >
        Message {officer ? firstName || 'your loan officer' : 'your loan team'}
      </button>
    </section>
  )
}
