import { useEffect } from 'react'
import { AppState } from 'react-native'
import {
  refreshNotificationDevice,
  retryPendingLogout,
} from '../auth/nativeAppAuth'
import {
  subscribeFcmRefresh,
  subscribePushReception,
} from './nativePushProvider'
import { pushInbox } from './pushInbox'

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
    pushInbox.setActive(AppState.currentState === 'active')
    let stopReception: (() => void) | undefined
    try {
      stopReception = subscribePushReception()
    } catch {
      // Expo Go / an older binary may lack the configured Firebase native module.
    }
    const appState = AppState.addEventListener('change', (state) => {
      pushInbox.setActive(state === 'active')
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
      stopReception?.()
      pushInbox.setActive(false)
    }
  }, [])
}
