import { useEffect } from 'react'
import { AppState } from 'react-native'
import { retryPendingDeviceBinding } from '../auth/nativeAppAuth'
import { nativeNotifications } from './nativeNotifications'
import { subscribeFcmRefresh } from './nativePushProvider'

export const useNativeNotifications = () => {
  useEffect(() => {
    let active = true
    let unsubscribe: (() => void) | undefined
    const refresh = () => {
      void nativeNotifications
        .refresh()
        .catch(() => undefined)
        .then(() => (active ? retryPendingDeviceBinding() : undefined))
    }
    refresh()
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh()
    })
    void subscribeFcmRefresh(refresh)
      .then((stop) => {
        if (active) unsubscribe = stop
        else stop()
      })
      .catch(() => undefined)
    return () => {
      active = false
      appState.remove()
      unsubscribe?.()
    }
  }, [])
}
