import { useCallback, useEffect, useState } from 'react'
import {
  CLIENT_UPDATES_CHANGED_EVENT,
  getUnseenClientUpdateCount,
} from '@/lib/admin/client-update-reports'

/** Pastille rouge = PDF « mises à jour cliente » pas encore ouverts. */
export function useClientUpdateBadgeCount(enabled: boolean) {
  const [count, setCount] = useState(0)

  const refresh = useCallback(() => {
    if (!enabled) {
      setCount(0)
      return
    }
    setCount(getUnseenClientUpdateCount())
  }, [enabled])

  useEffect(() => {
    refresh()
    if (!enabled) return

    const onChange = () => refresh()
    window.addEventListener(CLIENT_UPDATES_CHANGED_EVENT, onChange)
    window.addEventListener('storage', onChange)
    return () => {
      window.removeEventListener(CLIENT_UPDATES_CHANGED_EVENT, onChange)
      window.removeEventListener('storage', onChange)
    }
  }, [enabled, refresh])

  return count
}
