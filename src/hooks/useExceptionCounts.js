import { useEffect, useState } from 'react'
import { COUNTS_CHANGED, fetchExceptionCounts } from '../api/exceptions'

const REFRESH_MS = 60_000

/**
 * Pending exceptions and open sync issues, for the badges: { exceptions, syncIssues }.
 * Reloads after a change made here, when the window regains focus, and every minute (sync issues
 * are opened by the server).
 */
export function useExceptionCounts() {
  const [counts, setCounts] = useState({ exceptions: 0, syncIssues: 0 })

  useEffect(() => {
    // Only the latest request may set the counts, so a slow older one can't undo it
    let latest = 0
    function load() {
      const request = ++latest
      fetchExceptionCounts()
        .then((data) => {
          if (request !== latest) return
          setCounts({ exceptions: data?.exceptions ?? 0, syncIssues: data?.sync_issues ?? 0 })
        })
        .catch(() => {}) // Keep the last counts; the next reload tries again
    }

    load()
    const timer = setInterval(() => !document.hidden && load(), REFRESH_MS)
    window.addEventListener('focus', load)
    window.addEventListener(COUNTS_CHANGED, load)
    return () => {
      latest = -1
      clearInterval(timer)
      window.removeEventListener('focus', load)
      window.removeEventListener(COUNTS_CHANGED, load)
    }
  }, [])

  return counts
}
