import { useEffect, useState, type ReactNode } from 'react'
import { showToast } from '@hashi/hds-ui'
import {
  APP_SESSION_HANDOFF_ENDED,
  APP_SESSION_HANDOFF_USER_AGENT,
} from '@hashi/mobile-webview-protocol/auth'

import { ROUTES } from '@/app/router/path'
import { getShouldRenderDuringAuthRestore } from '@/app/providers/authSessionRestorePolicy'
import { getAuthMe } from '@/features/auth/api/getAuthMe'
import { notifyAppleOnboardingExpired } from '@/features/auth/api/appleOnboarding'
import { requestAppWebViewSession } from '@/features/auth/api/appWebViewSession'
import { requestTokenReissue } from '@/shared/api/requestTokenReissue'
import { checkIsAuthRequiredError } from '@/shared/api/apiError'
import { getErrorPresentation } from '@/shared/api/errorPresentation'
import { captureError } from '@/shared/lib/sentry'
import { queryClient } from '@/shared/lib/queryClient'
import {
  isHashiApp,
  supportsAppAppleOnboarding,
} from '@/shared/auth/appAuthChannel'
import { LoadingScreen } from '@/shared/components/loadingScreen'
import {
  clearAuthSession,
  getAccessToken,
  getAuthSessionStatus,
  getAuthSessionVersion,
  getAuthSubjectId,
  setAccessToken,
  setOnboardingSession,
  startAuthenticatedSession,
} from '@/shared/auth/authSession'

interface AuthSessionRestoreGateProps {
  children: ReactNode
  pathname?: string
}

let authSessionRestore:
  | { sessionVersion: number; promise: Promise<void> }
  | undefined

const getCurrentPathname = () => {
  if (typeof window === 'undefined') {
    return undefined
  }

  return window.location.pathname
}

const restoreAuthSessionOnce = async (revalidate: boolean) => {
  const sessionVersion = getAuthSessionVersion()
  const previousToken = getAccessToken()
  const previousStatus = getAuthSessionStatus()
  const previousSubjectId = getAuthSubjectId()
  const canRestore = () =>
    getAuthSessionVersion() === sessionVersion &&
    getAccessToken() === previousToken &&
    getAuthSessionStatus() === previousStatus

  if (isHashiApp()) {
    if (previousToken) return
    const expectsSavedSession = () =>
      (window as Window & { [APP_SESSION_HANDOFF_ENDED]?: boolean })[
        APP_SESSION_HANDOFF_ENDED
      ] !== true &&
      window.navigator.userAgent
        .split(/\s+/)
        .includes(APP_SESSION_HANDOFF_USER_AGENT)
    const canResumeAppleOnboarding = () =>
      supportsAppAppleOnboarding() && getCurrentPathname() === ROUTES.profileNew
    const resumeAppleOnboarding = canResumeAppleOnboarding()
    if (resumeAppleOnboarding && previousStatus === 'onboarding') return
    try {
      const session = await (resumeAppleOnboarding
        ? requestAppWebViewSession('restore', { resumeAppleOnboarding: true })
        : requestAppWebViewSession('restore'))
      if (!canRestore()) return
      if (session.status === 'authenticated') {
        startAuthenticatedSession(
          session.accessToken,
          session.subjectId ?? undefined,
        )
      } else if (
        session.status === 'apple-onboarding' &&
        canResumeAppleOnboarding()
      ) {
        setOnboardingSession('apple', session.onboarding)
      } else if (
        session.status === 'apple-onboarding-expired' &&
        canResumeAppleOnboarding()
      ) {
        notifyAppleOnboardingExpired()
      }
    } catch (error) {
      if (
        canRestore() &&
        (expectsSavedSession() ||
          (resumeAppleOnboarding && canResumeAppleOnboarding()))
      )
        throw error
      // Do not invalidate a queued login if there was no web session to clear.
      if (canRestore() && previousStatus !== 'unauthenticated') {
        clearAuthSession()
      }
    }
    return
  }

  let accessToken: string | undefined

  try {
    const reissueResult = await requestTokenReissue()
    accessToken = reissueResult.accessToken
  } catch (cause) {
    if (!canRestore()) return
    if (!checkIsAuthRequiredError(cause)) throw cause
  }

  try {
    const authMe = await getAuthMe(accessToken)
    if (!canRestore()) return

    if (accessToken && authMe.role === 'USER') {
      const accountChanged =
        previousStatus === 'authenticated' &&
        previousSubjectId !== authMe.subjectId
      if (
        revalidate &&
        (previousStatus !== 'authenticated' || accountChanged)
      ) {
        startAuthenticatedSession(accessToken, authMe.subjectId ?? undefined)
      } else {
        setAccessToken(accessToken, authMe.subjectId ?? undefined)
      }
      if (accountChanged) {
        queryClient.removeQueries({ type: 'inactive' })
        queryClient.getMutationCache().clear()
        void queryClient.resetQueries({ type: 'active' })
      }
    } else if (!accessToken && authMe.role === 'ONBOARDING') {
      setOnboardingSession()
    } else {
      clearAuthSession()
    }
  } catch (cause) {
    if (!canRestore()) return
    if (!checkIsAuthRequiredError(cause)) throw cause
    clearAuthSession(previousStatus === 'authenticated' ? 'expired' : undefined)
  }
}

const restoreAuthSession = (revalidate: boolean) => {
  const sessionVersion = getAuthSessionVersion()
  if (authSessionRestore?.sessionVersion !== sessionVersion) {
    const promise = restoreAuthSessionOnce(revalidate).finally(() => {
      if (authSessionRestore?.promise === promise)
        authSessionRestore = undefined
    })
    authSessionRestore = { sessionVersion, promise }
  }

  return authSessionRestore.promise
}

export const AuthSessionRestoreGate = ({
  children,
  pathname,
}: AuthSessionRestoreGateProps) => {
  const [isRestoreCompleted, setIsRestoreCompleted] = useState(() =>
    Boolean(getAccessToken()),
  )
  const [restoreError, setRestoreError] = useState<unknown>()
  const currentPathname = pathname ?? getCurrentPathname()
  const shouldRenderChildren =
    isRestoreCompleted ||
    Boolean(getAccessToken()) ||
    getShouldRenderDuringAuthRestore(currentPathname)

  useEffect(() => {
    let isMounted = true

    const completeAuthSessionRestore = async (revalidate = false) => {
      try {
        await restoreAuthSession(revalidate)
      } catch (cause) {
        if (!isMounted) return
        if (revalidate) {
          captureError(cause)
          showToast({ children: getErrorPresentation(cause).message })
        } else {
          setRestoreError(cause)
        }
      } finally {
        if (isMounted) {
          setIsRestoreCompleted(true)
        }
      }
    }

    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) void completeAuthSessionRestore(true)
    }
    window.addEventListener('pageshow', handlePageShow)
    if (!getAccessToken()) void completeAuthSessionRestore()

    return () => {
      isMounted = false
      window.removeEventListener('pageshow', handlePageShow)
    }
  }, [])

  if (restoreError) throw restoreError

  if (!shouldRenderChildren) {
    return isHashiApp() ? (
      <LoadingScreen message="로그인 상태를 확인하고 있어요" />
    ) : null
  }

  return children
}
