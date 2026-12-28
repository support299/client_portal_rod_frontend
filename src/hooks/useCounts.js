import { useEffect, useState } from 'react'
import { COUNTS_CHANGED } from '../api/exceptions'

const REFRESH_MS = 60_000

/**
 * What fetchCounts returns, kept fresh for the badges; {} until it first loads.
 * Reloads after a change made here, when the window regains focus, and every minute (borrowers,
 * teammates and the server add items too). fetchCounts must be a stable function; changedEvent is
 * the window event that says these counts changed.
 */
export function useCounts(fetchCounts, changedEvent = COUNTS_CHANGED) {
  const [counts, setCounts] = useState({})

  useEffect(() => {
    // Only the latest request may set the counts, so a slow older one can't undo it
    let latest = 0
    function load() {
      const request = ++latest
      fetchCounts()
        .then((data) => {
          if (request === latest) setCounts(data ?? {})
        })
        .catch(() => {}) // Keep the last counts; the next reload tries again
    }

    load()
    const timer = setInterval(() => !document.hidden && load(), REFRESH_MS)
    window.addEventListener('focus', load)
    window.addEventListener(changedEvent, load)
    return () => {
      latest = -1
      clearInterval(timer)
      window.removeEventListener('focus', load)
      window.removeEventListener(changedEvent, load)
    }
  }, [fetchCounts, changedEvent])

  return counts
}
