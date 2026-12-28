export default function RecentActivity({ items = [] }) {
  return (
    <section>
      <h2 className="text-base font-semibold text-slate-900">Recent activity</h2>

      {items.length === 0 ? (
        <p className="mt-2 text-sm text-slate-500">No activity yet.</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {items.map((item) => (
            <li key={item.id} className="text-sm">
              <p className="break-words text-slate-900">{item.title}</p>
              <p className="text-slate-500">
                {item.time}
                {item.you && <span className="font-medium text-amber-800"> · Waiting on you</span>}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
