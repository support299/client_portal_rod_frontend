import { useEffect, useRef } from 'react'
import { UNREAD_CHANGED, fetchUnreadMessageCount, notifyUnreadChanged } from '../api/chats'
import { useChatSocket } from './useChatSocket'
import { useCounts } from './useCounts'

const CHAT_EVENTS = new Set(['message', 'read', 'removed'])
// Long enough for an open chat to mark a new message read first, so the badge doesn't flash
const SETTLE_MS = 500

/** Unread messages across the user's chats, for the Messages badge; live over the chat socket. */
export function useUnreadMessages() {
  const counts = useCounts(fetchUnreadMessageCount, UNREAD_CHANGED)
  const timer = useRef(null)

  function reloadSoon() {
    clearTimeout(timer.current)
    timer.current = setTimeout(notifyUnreadChanged, SETTLE_MS)
  }

  useEffect(() => () => clearTimeout(timer.current), [])

  useChatSocket({
    // Catch up on anything sent while the connection was down
    onOpen: (reconnected) => reconnected && reloadSoon(),
    onEvent: (event) => CHAT_EVENTS.has(event.type) && reloadSoon(),
  })

  return counts.unread ?? 0
}
