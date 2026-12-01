import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

import {
  getNativeNavigation,
  goBackOr,
  hasInAppBackEntry,
  useNativeBack,
} from '@/shared/navigation/nativeNavigation'

export const useReservationExit = (hasChanges: boolean, fallback: string) => {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [open, onOpenChange] = useState(false)
  const onBack = () => {
    if (hasChanges) onOpenChange(true)
    else if (getNativeNavigation()) return goBackOr(navigate, fallback)
    else void navigate(-1)
  }
  useNativeBack(onBack)

  const onExit = () => {
    if (getNativeNavigation() && !hasInAppBackEntry()) {
      void goBackOr(navigate, fallback)
      return
    }
    void navigate(pathname, { replace: true, state: null })
    void navigate(-1)
  }

  return { onBack, dialog: { open, onOpenChange, onExit } }
}
