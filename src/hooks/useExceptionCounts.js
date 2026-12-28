import { fetchExceptionCounts } from '../api/exceptions'
import { useCounts } from './useCounts'

/** Pending exceptions and open sync issues, for the badges: { exceptions, syncIssues }. */
export function useExceptionCounts() {
  const counts = useCounts(fetchExceptionCounts)
  return { exceptions: counts.exceptions ?? 0, syncIssues: counts.sync_issues ?? 0 }
}
