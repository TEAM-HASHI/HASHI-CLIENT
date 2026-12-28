import { useEffect, useSyncExternalStore } from 'react'
import { pushInbox } from './pushInbox'

export const usePushBanner = () => {
  const { banner } = useSyncExternalStore(
    pushInbox.subscribe,
    pushInbox.getSnapshot,
  )
  useEffect(() => {
    if (!banner) return
    const timer = setTimeout(() => {
      if (pushInbox.getSnapshot().banner === banner) pushInbox.dismissBanner()
    }, 5_000)
    return () => clearTimeout(timer)
  }, [banner])
  return banner
}
