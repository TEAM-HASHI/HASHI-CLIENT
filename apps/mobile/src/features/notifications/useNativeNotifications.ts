import { useEffect } from 'react'
import { AppState } from 'react-native'
import {
  retryPendingLogout,
  refreshNotificationDevice,
} from '../auth/nativeAppAuth'
import { subscribeFcmRefresh } from './nativePushProvider'

export const useNativeNotifications = () => {
  useEffect(() => {
    let active = true
    let unsubscribe: (() => void) | undefined
    const refresh = () => {
      void retryPendingLogout()
        .then((result) => {
          if (!active || result?.status === 'logout-unconfirmed') return
          return refreshNotificationDevice()
        })
        .catch(() => undefined)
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
