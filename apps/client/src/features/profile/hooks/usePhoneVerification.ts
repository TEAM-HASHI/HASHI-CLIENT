import { useMutation } from '@tanstack/react-query'
import {
  APPLE_ONBOARDING_RESUMED_EVENT,
  type AppleOnboardingPhone,
} from '@hashi/mobile-webview-protocol/auth'
import { useEffect, useEffectEvent, useRef, useState } from 'react'

import {
  confirmPhoneChallenge,
  issuePhoneChallenge,
  type PhoneVerificationScope,
} from '@/features/profile/api/profilePhoneVerification'
import { PROFILE_PHONE_DUPLICATE_MESSAGE } from '@/features/profile/utils/profileApiError'
import { isApiError } from '@/shared/api/apiError'
import { getErrorPresentation } from '@/shared/api/errorPresentation'
import { isHashiApp } from '@/shared/auth/appAuthChannel'
import {
  getAuthSessionVersion,
  hasAppleOnboardingSession,
  subscribeAuthSession,
} from '@/shared/auth/authSession'
import { captureError } from '@/shared/lib/sentry'

interface Challenge {
  challengeId: string
  expiresAt: number
}

type PhoneVerificationState =
  | { phase: 'idle' | 'changed' | 'expired' | 'verified' }
  | { phase: 'issued' | 'unconfirmed'; challenge: Challenge }

export const checkIsVerifiablePhoneNumber = (phone: string) =>
  /^010\d{8}$/.test(phone)

const INSTRUCTIONS = '문자를 보낸 후 인증확인을 눌러주세요'
const EXPIRED_MESSAGE = '인증 시간이 만료되었어요. 다시 시도해주세요.'

const restorePhoneVerification = (
  restored: AppleOnboardingPhone | undefined,
  phone: string,
): PhoneVerificationState => {
  if (!restored || restored.phone !== phone) return { phase: 'idle' }
  if (!('challengeId' in restored)) return { phase: restored.phase }
  if (restored.expiresAt <= Date.now()) return { phase: 'expired' }
  return {
    phase: restored.phase,
    challenge: {
      challengeId: restored.challengeId,
      expiresAt: restored.expiresAt,
    },
  }
}

const isCurrentVerification = (signal: AbortSignal, sessionVersion: number) =>
  !signal.aborted && getAuthSessionVersion() === sessionVersion

const openSmsComposer = (href: string) => {
  const link = document.createElement('a')
  link.href = href
  link.click()
}

export const usePhoneVerification = ({
  scope,
  phone,
  enabled,
  canIssue,
  restoredPhone,
}: {
  scope: PhoneVerificationScope
  phone: string
  enabled: boolean
  canIssue: boolean
  restoredPhone?: AppleOnboardingPhone
}) => {
  const [restoredState] = useState(() =>
    enabled && scope === 'onboarding'
      ? restorePhoneVerification(restoredPhone, phone)
      : { phase: 'idle' as const },
  )
  const [state, setState] = useState(restoredState)
  const [errorMessage, setErrorMessage] = useState('')
  const pending = useRef<AbortController | null>(null)
  const lastAutoChecked = useRef<Challenge | null>(null)
  const webSmsReturn = useRef<{
    challenge: Challenge
    phase: 'opened' | 'hidden' | 'returned'
  } | null>(null)
  const { reset, mutateAsync, isPending } = useMutation({
    mutationFn: async ({
      challenge,
      phone,
      signal,
    }: {
      challenge?: Challenge
      phone: string
      signal: AbortSignal
      sessionVersion: number
    }) =>
      challenge
        ? confirmPhoneChallenge(scope, phone, challenge.challengeId, signal)
        : issuePhoneChallenge(scope, phone, signal),
    // The verification field handles errors without the default mutation toast.
    onError: (error, { signal, sessionVersion }) => {
      if (isCurrentVerification(signal, sessionVersion)) captureError(error)
    },
    retry: false,
  })

  const challenge = 'challenge' in state ? state.challenge : undefined
  const isAppleOnboarding =
    scope === 'onboarding' && hasAppleOnboardingSession()
  const isMobileWebOnboarding =
    scope === 'onboarding' &&
    !isAppleOnboarding &&
    typeof window !== 'undefined' &&
    !isHashiApp() &&
    /Android|iPhone|iPad|iPod/i.test(window.navigator.userAgent)

  useEffect(() => {
    let sessionVersion = getAuthSessionVersion()
    const unsubscribe = subscribeAuthSession(() => {
      const nextVersion = getAuthSessionVersion()
      if (nextVersion === sessionVersion) return
      sessionVersion = nextVersion
      pending.current?.abort()
      pending.current = null
      webSmsReturn.current = null
      reset()
      setState({ phase: 'idle' })
      setErrorMessage('')
    })
    return () => {
      unsubscribe()
      pending.current?.abort()
    }
  }, [reset])

  useEffect(() => {
    if (!challenge) return
    const timer = window.setTimeout(
      () => {
        setState((current) =>
          'challenge' in current && current.challenge === challenge
            ? { phase: 'expired' }
            : current,
        )
        setErrorMessage('')
      },
      Math.max(0, challenge.expiresAt - Date.now()),
    )
    return () => window.clearTimeout(timer)
  }, [challenge])

  const resetVerification = () => {
    pending.current?.abort()
    pending.current = null
    webSmsReturn.current = null
    reset()
    setState(state.phase === 'idle' ? state : { phase: 'changed' })
    setErrorMessage('')
  }

  const submitVerification = async () => {
    if (!enabled || !canIssue || pending.current || state.phase === 'verified')
      return
    if (challenge && webSmsReturn.current?.challenge === challenge)
      webSmsReturn.current = null
    if (challenge && Date.now() >= challenge.expiresAt) {
      setState({ phase: 'expired' })
      setErrorMessage('')
      return
    }

    const controller = new AbortController()
    const sessionVersion = getAuthSessionVersion()
    const startedAt = Date.now()
    const isCurrent = () =>
      isCurrentVerification(controller.signal, sessionVersion)
    pending.current = controller
    setErrorMessage('')

    try {
      const result = await mutateAsync({
        challenge,
        phone,
        signal: controller.signal,
        sessionVersion,
      })
      if (!isCurrent()) return
      if (typeof result === 'boolean') {
        if (result) setState({ phase: 'verified' })
        else if (challenge && Date.now() < challenge.expiresAt) {
          setState({ phase: 'unconfirmed', challenge })
        } else setState({ phase: 'expired' })
        return
      }

      const expiresAt = startedAt + result.expiresInSeconds * 1000
      if (Date.now() >= expiresAt) {
        setState({ phase: 'expired' })
        return
      }
      const separator = /iPhone|iPad|iPod/i.test(navigator.userAgent)
        ? '&'
        : '?'
      const smsHref = `sms:${result.recipient}${separator}body=${encodeURIComponent(result.text)}`
      const issuedChallenge = { challengeId: result.challengeId, expiresAt }
      setState({ phase: 'issued', challenge: issuedChallenge })
      if (isMobileWebOnboarding)
        webSmsReturn.current = { challenge: issuedChallenge, phase: 'opened' }
      try {
        openSmsComposer(smsHref)
      } catch {
        webSmsReturn.current = null
        setState({ phase: 'changed' })
        setErrorMessage('문자 앱을 열지 못했어요. 다시 인증해 주세요.')
      }
    } catch (error) {
      if (!isCurrent()) return
      const code = isApiError(error) ? error.code : undefined
      if (
        challenge &&
        (Date.now() >= challenge.expiresAt || code === 'USER-020')
      ) {
        setState({ phase: 'expired' })
      } else if (code === 'USER-021') {
        if (challenge) setState({ phase: 'changed' })
        setErrorMessage(
          challenge
            ? '인증 확인 횟수를 초과했어요. 다시 인증해 주세요.'
            : '잠시 후 번호 인증을 다시 시도해주세요.',
        )
      } else if (scope === 'member' && code === 'USER-003') {
        setErrorMessage(PROFILE_PHONE_DUPLICATE_MESSAGE)
      } else if (code === 'USER-024') {
        setErrorMessage('올바른 휴대폰 번호를 입력해 주세요.')
      } else {
        setErrorMessage(
          code === 'USER-022'
            ? '현재 휴대폰 번호 인증을 이용할 수 없어요. 잠시 후 다시 시도해 주세요.'
            : getErrorPresentation(error).message,
        )
      }
    } finally {
      if (pending.current === controller) pending.current = null
    }
  }

  const confirmOnReturn = useEffectEvent((webChallenge?: Challenge) => {
    if (
      (webChallenge ? !isMobileWebOnboarding : !isAppleOnboarding) ||
      !enabled ||
      !canIssue ||
      pending.current ||
      state.phase !== 'issued' ||
      (webChallenge && state.challenge !== webChallenge) ||
      lastAutoChecked.current === state.challenge
    )
      return

    lastAutoChecked.current = state.challenge
    void submitVerification()
  })

  useEffect(() => {
    if (scope !== 'onboarding' || !enabled) return
    const onResume = () => confirmOnReturn()
    window.addEventListener(APPLE_ONBOARDING_RESUMED_EVENT, onResume)
    return () =>
      window.removeEventListener(APPLE_ONBOARDING_RESUMED_EVENT, onResume)
  }, [scope, enabled])

  useEffect(() => {
    // A replacement WebView can mount after the native foreground event.
    if (state === restoredState && canIssue) confirmOnReturn()
  }, [state, restoredState, canIssue])

  useEffect(() => {
    if (!isMobileWebOnboarding || !enabled) return
    const onVisibilityChange = () => {
      const attempt = webSmsReturn.current
      if (!attempt) return
      if (document.visibilityState === 'hidden' && attempt.phase === 'opened') {
        attempt.phase = 'hidden'
      } else if (
        document.visibilityState === 'visible' &&
        attempt.phase === 'hidden'
      ) {
        attempt.phase = 'returned'
        confirmOnReturn(attempt.challenge)
      }
    }
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () =>
      document.removeEventListener('visibilitychange', onVisibilityChange)
  }, [enabled, isMobileWebOnboarding])

  useEffect(() => {
    // A fast return can arrive before the issued challenge is rendered.
    const attempt = webSmsReturn.current
    if (attempt?.phase === 'returned') confirmOnReturn(attempt.challenge)
  }, [state, isPending, canIssue, enabled])

  const labels = {
    idle: '인증하기',
    issued: '인증 확인',
    unconfirmed: '다시 확인',
    expired: '다시 인증',
    changed: '다시 인증',
    verified: '인증완료',
  }
  const initialInstructions = isAppleOnboarding
    ? '문자를 보낸 뒤 앱으로 돌아오면 인증을 확인해요.'
    : isMobileWebOnboarding
      ? '문자를 보낸 뒤 이 화면으로 돌아오면 인증을 확인해요.'
      : scope === 'onboarding'
        ? '문자를 보낸 후 인증하기를 눌러주세요'
        : INSTRUCTIONS
  const messages = {
    idle: phone ? initialInstructions : '',
    issued:
      isAppleOnboarding || isMobileWebOnboarding
        ? initialInstructions
        : INSTRUCTIONS,
    unconfirmed: '문자를 확인하지 못했어요. 다시 확인해주세요.',
    expired: EXPIRED_MESSAGE,
    changed: '번호를 변경했어요. 다시 인증해주세요.',
    verified: '휴대폰 번호 인증이 완료되었어요.',
  }

  return {
    verified: state.phase === 'verified',
    resetVerification,
    invalidateVerification: () => setState({ phase: 'expired' }),
    controls: {
      label: labels[state.phase],
      message: errorMessage || messages[state.phase],
      isError:
        Boolean(errorMessage) ||
        state.phase === 'unconfirmed' ||
        state.phase === 'expired' ||
        state.phase === 'changed',
      verified: state.phase === 'verified',
      disabled: !canIssue || state.phase === 'verified',
      isPending,
      onPress: () => void submitVerification(),
    },
  }
}
