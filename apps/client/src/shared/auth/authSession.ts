export type AuthSessionStatus =
  | 'authenticated'
  | 'onboarding'
  | 'unauthenticated'

let currentAccessToken: string | undefined
let currentSubjectId: number | undefined
let authSessionVersion = 0
let expiredSessionVersion: number | undefined
let currentAuthSessionStatus: AuthSessionStatus = 'unauthenticated'
let appleOnboarding = false
const authSessionListeners = new Set<() => void>()

const notifyAuthSessionListeners = () => {
  authSessionListeners.forEach((listener) => {
    listener()
  })
}

export const setAccessToken = (
  accessToken: string,
  subjectId = currentSubjectId,
) => {
  currentAccessToken = accessToken
  currentSubjectId = subjectId
  currentAuthSessionStatus = 'authenticated'
  appleOnboarding = false
  notifyAuthSessionListeners()
}

export const startAuthenticatedSession = (
  accessToken: string,
  subjectId?: number,
) => {
  authSessionVersion += 1
  currentSubjectId = subjectId
  setAccessToken(accessToken)
}

export const setOnboardingSession = (provider?: 'apple') => {
  authSessionVersion += 1
  currentAccessToken = undefined
  currentSubjectId = undefined
  currentAuthSessionStatus = 'onboarding'
  appleOnboarding = provider === 'apple'
  notifyAuthSessionListeners()
}

export const getAccessToken = () => {
  return currentAccessToken
}

export const getAuthSessionStatus = () => {
  return currentAuthSessionStatus
}

export const hasAppleOnboardingSession = () => appleOnboarding

export const getAuthSubjectId = () => currentSubjectId

export const clearAuthSession = (reason?: 'expired') => {
  expiredSessionVersion = reason === 'expired' ? authSessionVersion : undefined
  authSessionVersion += 1
  currentAccessToken = undefined
  currentSubjectId = undefined
  currentAuthSessionStatus = 'unauthenticated'
  appleOnboarding = false
  notifyAuthSessionListeners()
}

export const getAuthSessionVersion = () => authSessionVersion

export const wasAuthSessionExpired = (version: number) =>
  expiredSessionVersion === version &&
  authSessionVersion === version + 1 &&
  currentAuthSessionStatus === 'unauthenticated'

export const subscribeAuthSession = (listener: () => void) => {
  authSessionListeners.add(listener)

  return () => {
    authSessionListeners.delete(listener)
  }
}
