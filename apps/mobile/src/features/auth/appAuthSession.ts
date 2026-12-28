import { accessTokenExpiry } from './accessTokenExpiry'
import { updateAppleOnboardingPhone } from './appleOnboardingPhone'
import type { PendingAppLogout } from './pendingAppLogout'
import {
  isAppleOnboardingRead,
  type AppleOnboardingDraft,
  type AppleOnboardingResume,
  type AppleOnboardingRequest,
  type AppleOnboardingResponse,
} from '@hashi/mobile-webview-protocol/auth'

export type AppTokens = { accessToken: string; refreshToken: string }
type AppProof = { codeChallenge: string; codeVerifier: string }
type LoginResult =
  | { registered: true; tokens: AppTokens }
  | { registered: false; onboardingToken?: string }

export type AppAuthResult =
  | { status: 'exchange'; code: string; codeVerifier: string }
  | { status: 'apple-onboarding'; onboarding: AppleOnboardingResume }
  | { status: 'unregistered'; onboarding?: AppleOnboardingResume }
  | {
      status: 'apple-onboarding-expired' | 'apple-onboarding-completed'
    }
  | AppleOnboardingResponse
  | {
      status: 'signed-out' | 'cancelled' | 'logout-unconfirmed'
    }

export class AppSessionExpired extends Error {}
export class AppSessionRestoreRejected extends Error {}
export class ReviewSessionAlreadyPresent extends Error {}

const isAccessRejected = (error: unknown) =>
  error instanceof AppSessionExpired ||
  (error instanceof Error && error.cause instanceof AppSessionExpired)

const NATIVE_LOGIN_TIMEOUT_MS = 120_000
const MAX_REFRESH_LENGTH = 4096

type Dependencies = {
  readRefresh: () => Promise<string | null>
  writeRefresh: (token: string) => Promise<void>
  clearRefresh: () => Promise<void>
  readLogoutIntent: () => Promise<boolean>
  writeLogoutIntent: (pending: boolean) => Promise<void>
  readPendingLogout: () => Promise<PendingAppLogout | null>
  writePendingLogout: (pending: PendingAppLogout | null) => Promise<void>
  getKakaoAccessToken: (signal: AbortSignal) => Promise<string | null>
  login: (kakaoAccessToken: string) => Promise<LoginResult>
  loginForReview?: (loginId: string, password: string) => Promise<AppTokens>
  apple?: {
    getAuthorizationCode: (signal: AbortSignal) => Promise<string | null>
    login: (authorizationCode: string) => Promise<LoginResult>
    canRestoreOnboarding?: (onboardingToken: string) => Promise<boolean>
    requestOnboarding?: (
      request: AppleOnboardingRequest,
      token: string,
      signal?: AbortSignal,
    ) => Promise<
      AppleOnboardingResponse | { status: 'completed'; tokens: AppTokens }
    >
  }
  reissue: (refresh: string) => Promise<AppTokens>
  logout: (refresh: string) => Promise<void>
  createProof: () => Promise<AppProof>
  issueCode: (access: string, challenge: string) => Promise<string>
  onAuthenticated?: (access: string, isCurrent: () => boolean) => Promise<void>
}

export const createAppAuthSession = (deps: Dependencies) => {
  let queue: Promise<unknown> = Promise.resolve()
  let generation = 0
  let restoreAllowed = true
  let refreshForLogout: string | undefined
  let cachedAccess:
    | { token: string; expiresAt: number; fromDeviceRefresh: boolean }
    | undefined
  let unknownRevocation = false
  let pendingAppleOnboarding:
    | { token: string; resume: AppleOnboardingResume }
    | undefined
  let nextOnboardingId = 0
  let appleSignupCompleted = false
  let pendingRestore: Promise<AppAuthResult> | undefined
  let pendingLogin:
    | {
        result: Promise<AppAuthResult>
        controller: AbortController
        provider: 'Kakao' | 'Apple'
      }
    | undefined

  const enqueue = <T>(action: () => Promise<T>) => {
    const result = queue.then(action)
    queue = result.catch(() => undefined)
    return result
  }

  const waitForCredential = async (
    controller: AbortController,
    provider: 'Kakao' | 'Apple',
    getCredential: Dependencies['getKakaoAccessToken'],
  ) => {
    const { signal } = controller
    let cancel!: () => void
    let timer!: ReturnType<typeof setTimeout>
    const interruption = new Promise<null>((resolve, reject) => {
      cancel = () => resolve(null)
      signal.addEventListener('abort', cancel)
      timer = setTimeout(() => {
        reject(new Error(`${provider} login timed out`))
        controller.abort()
      }, NATIVE_LOGIN_TIMEOUT_MS)
    })
    try {
      // A late native credential must never reach HASHI after cancellation.
      return await Promise.race([interruption, getCredential(signal)])
    } finally {
      clearTimeout(timer)
      signal.removeEventListener('abort', cancel)
    }
  }

  const exchange = async (
    accessToken: string,
    version: number,
  ): Promise<AppAuthResult> => {
    if (version !== generation) return { status: 'signed-out' }
    const { codeChallenge, codeVerifier } = await deps.createProof()
    if (version !== generation) return { status: 'signed-out' }
    const code = await deps.issueCode(accessToken, codeChallenge)
    const notify = deps.onAuthenticated
    if (notify) {
      // The one-time WebView code expires after 60s; device work must not delay it.
      void Promise.resolve()
        .then(() =>
          version === generation
            ? notify(accessToken, () => version === generation)
            : undefined,
        )
        .catch(() => undefined)
    }
    return version === generation
      ? { status: 'exchange', code, codeVerifier }
      : { status: 'signed-out' }
  }

  const saveTokens = async (
    tokens: AppTokens,
    version: number,
    fromDeviceRefresh = false,
  ) => {
    // Rotation invalidates the persisted token even if SecureStore cannot save its replacement.
    cachedAccess = undefined
    refreshForLogout = tokens.refreshToken
    unknownRevocation = false
    if (version !== generation) return false
    await deps.writeRefresh(tokens.refreshToken)
    if (version !== generation) return false
    // Only explicit login reaches this point while restore is blocked.
    if (!restoreAllowed) {
      await deps.writeLogoutIntent(false)
    }
    if (version === generation) {
      restoreAllowed = true
      cachedAccess = {
        token: tokens.accessToken,
        expiresAt: accessTokenExpiry(tokens.accessToken),
        fromDeviceRefresh,
      }
    }
    return version === generation
  }

  const retireSavedSession = async (refresh: string) => {
    cachedAccess = undefined
    restoreAllowed = false
    unknownRevocation = true
    refreshForLogout = refresh
    // Keep proof only for logout; a cold restore must never authenticate with it.
    await deps.writePendingLogout({ refreshToken: refresh })
    await deps.clearRefresh()
    refreshForLogout = undefined
  }

  const completeLogout = async (): Promise<AppAuthResult> => {
    let pending: PendingAppLogout | null = null
    let pendingUnreadable = false
    try {
      pending = await deps.readPendingLogout()
    } catch {
      pendingUnreadable = true
      unknownRevocation = true
    }
    let intentSaved = false
    try {
      await deps.writeLogoutIntent(true)
      intentSaved = true
    } catch {
      // The pending proof can independently keep automatic authentication blocked.
    }
    if (pendingUnreadable) {
      if (!intentSaved) throw new Error('App logout could not be secured')
      return { status: 'logout-unconfirmed' }
    }
    if (pending) unknownRevocation = true
    let refresh = pending ? pending.refreshToken : (refreshForLogout ?? null)
    if (!pending && !refresh) {
      try {
        refresh = await deps.readRefresh()
      } catch {
        unknownRevocation = true
        if (!intentSaved) throw new Error('App logout could not be secured')
        return { status: 'logout-unconfirmed' }
      }
    }
    if (!refresh && unknownRevocation) return { status: 'logout-unconfirmed' }
    if (refresh && (!refresh.trim() || refresh.length > MAX_REFRESH_LENGTH)) {
      unknownRevocation = true
      return { status: 'logout-unconfirmed' }
    }
    let pendingSaved = !refresh
    if (refresh) {
      refreshForLogout = refresh
      try {
        await deps.writePendingLogout({ refreshToken: refresh })
        pendingSaved = true
      } catch {
        // Never delete the last durable proof when its backup could not be saved.
      }
    }
    const [cleanup, revocation] = await Promise.allSettled([
      (async () => {
        if (!pendingSaved)
          throw new Error('Pending app logout could not be persisted')
        await deps.clearRefresh()
      })(),
      (async () => {
        if (refresh) await deps.logout(refresh)
      })(),
    ])
    const revoked = revocation.status === 'fulfilled'
    unknownRevocation = !revoked
    if (!intentSaved && !pendingSaved)
      throw new Error('App logout could not be secured')
    if (cleanup.status === 'fulfilled' && revoked) {
      try {
        await deps.writePendingLogout(null)
        refreshForLogout = undefined
        return { status: 'signed-out' }
      } catch {
        // Keep the proof/marker for another cleanup attempt, including cold start.
      }
    }
    return { status: 'logout-unconfirmed' }
  }

  const restoreSavedSession = async (
    version: number,
    mode: 'automatic' | 'explicit',
  ): Promise<AppAuthResult | null> => {
    if (version !== generation) return { status: 'signed-out' }
    let pending: PendingAppLogout | null
    try {
      pending = await deps.readPendingLogout()
    } catch (error) {
      restoreAllowed = false
      if (mode === 'automatic') throw error
      return { status: 'logout-unconfirmed' }
    }
    if (pending) {
      restoreAllowed = false
      if (mode === 'automatic') return null
      const cleanup = await completeLogout()
      return cleanup.status === 'signed-out' ? null : cleanup
    }
    if (!restoreAllowed) return null

    let refresh: string | null
    try {
      if (await deps.readLogoutIntent()) {
        restoreAllowed = false
        return null
      }
      if (version !== generation) return { status: 'signed-out' }
      refresh = refreshForLogout ?? (await deps.readRefresh())
    } catch (error) {
      if (mode === 'automatic') throw error
      if (version !== generation) return { status: 'signed-out' }
      // A new account must not overwrite proof of an unreadable old session.
      restoreAllowed = false
      const cleanup = await completeLogout()
      return cleanup.status === 'signed-out' ? null : cleanup
    }
    if (version !== generation) return { status: 'signed-out' }
    if (refresh === null) return null

    // Device registration may have rotated the session before the WebView loaded.
    if (
      mode === 'automatic' &&
      cachedAccess?.fromDeviceRefresh &&
      cachedAccess.expiresAt > Date.now() + 30_000
    ) {
      cachedAccess.fromDeviceRefresh = false
      try {
        return await exchange(cachedAccess.token, version)
      } catch (error) {
        if (!isAccessRejected(error)) throw error
        cachedAccess = undefined
        if (version !== generation) return { status: 'signed-out' }
      }
    }

    let tokens: AppTokens | undefined
    if (refresh.trim() && refresh.length <= MAX_REFRESH_LENGTH) {
      try {
        tokens = await deps.reissue(refresh)
      } catch (error) {
        if (
          !(error instanceof AppSessionExpired) &&
          !(mode === 'explicit' && error instanceof AppSessionRestoreRejected)
        ) {
          throw error
        }
      }
    }
    if (tokens) {
      if (!(await saveTokens(tokens, version))) return { status: 'signed-out' }
      try {
        return await exchange(tokens.accessToken, version)
      } catch (error) {
        if (mode !== 'explicit' || !(error instanceof AppSessionExpired))
          throw error
      }
    }

    if (version !== generation) return { status: 'signed-out' }
    try {
      await retireSavedSession(refreshForLogout ?? refresh)
    } catch (error) {
      if (mode === 'automatic') throw error
      if (version !== generation) return { status: 'signed-out' }
      restoreAllowed = false
    }
    if (mode === 'explicit') {
      const cleanup = await completeLogout()
      return cleanup.status === 'signed-out' ? null : cleanup
    }
    return null
  }

  const startLogin = (
    provider: 'Kakao' | 'Apple',
    getCredential: Dependencies['getKakaoAccessToken'],
    login: Dependencies['login'],
  ): Promise<AppAuthResult> => {
    if (pendingLogin) {
      return pendingLogin.provider === provider
        ? pendingLogin.result
        : Promise.resolve({ status: 'cancelled' })
    }
    pendingAppleOnboarding = undefined
    appleSignupCompleted = false
    const version = generation
    const controller = new AbortController()
    const result = enqueue(() => restoreSavedSession(version, 'explicit'))
      .then(async (restored): Promise<AppAuthResult> => {
        if (version !== generation) return { status: 'signed-out' }
        if (restored) return restored
        const credential = await waitForCredential(
          controller,
          provider,
          getCredential,
        )
        if (version !== generation) return { status: 'signed-out' }
        if (!credential) return { status: 'cancelled' }
        return enqueue(async () => {
          if (version !== generation) return { status: 'signed-out' }
          const result = await login(credential)
          if (!result.registered) {
            if (version !== generation) return { status: 'signed-out' }
            if (provider === 'Apple' && result.onboardingToken) {
              const resume = { id: ++nextOnboardingId }
              pendingAppleOnboarding = { token: result.onboardingToken, resume }
              return { status: 'unregistered', onboarding: resume }
            }
            return { status: 'unregistered' }
          }
          if (!(await saveTokens(result.tokens, version)))
            return { status: 'signed-out' }
          return exchange(result.tokens.accessToken, version)
        })
      })
      .finally(() => {
        if (pendingLogin?.result === result) pendingLogin = undefined
      })
    pendingLogin = { result, controller, provider }
    return result
  }

  return {
    loginForReview(loginId: string, password: string) {
      const version = generation
      return enqueue(async () => {
        if (!deps.loginForReview || version !== generation) return false
        if (
          (await deps.readPendingLogout()) ||
          refreshForLogout ||
          (await deps.readRefresh())
        )
          throw new ReviewSessionAlreadyPresent()
        const hadLogoutIntent = await deps.readLogoutIntent()
        if (version !== generation) return false
        if (hadLogoutIntent) restoreAllowed = false
        const tokens = await deps.loginForReview(loginId, password)
        pendingAppleOnboarding = undefined
        appleSignupCompleted = false
        return saveTokens(tokens, version)
      })
    },
    invalidateAccessToken(token: string) {
      if (cachedAccess?.token === token) cachedAccess = undefined
    },
    withAccessToken(action: (accessToken: string) => Promise<unknown>) {
      const version = generation
      return enqueue(async () => {
        if (
          !restoreAllowed ||
          version !== generation ||
          (await deps.readLogoutIntent()) ||
          (await deps.readPendingLogout())
        )
          return false
        if (version !== generation) return false
        if (cachedAccess && cachedAccess.expiresAt > Date.now() + 30_000) {
          try {
            await action(cachedAccess.token)
            return version === generation
          } catch (error) {
            if (!isAccessRejected(error)) throw error
            if (version !== generation) return false
          }
        }
        cachedAccess = undefined
        const refresh = refreshForLogout ?? (await deps.readRefresh())
        if (
          !refresh?.trim() ||
          refresh.length > MAX_REFRESH_LENGTH ||
          version !== generation
        )
          return false
        let tokens: AppTokens
        try {
          tokens = await deps.reissue(refresh)
        } catch (error) {
          if (!(error instanceof AppSessionExpired)) throw error
          if (version === generation) {
            await retireSavedSession(refresh)
          }
          return false
        }
        if (!(await saveTokens(tokens, version, true))) return false
        try {
          await action(tokens.accessToken)
        } catch (error) {
          if (isAccessRejected(error)) cachedAccess = undefined
          throw error
        }
        return version === generation
      })
    },
    login() {
      return startLogin('Kakao', deps.getKakaoAccessToken, deps.login)
    },
    loginWithApple() {
      const apple = deps.apple
      if (!apple) return Promise.resolve({ status: 'cancelled' } as const)
      return startLogin('Apple', apple.getAuthorizationCode, apple.login)
    },
    saveAppleOnboardingDraft(id: number, draft: AppleOnboardingDraft) {
      const session = pendingAppleOnboarding
      if (!session || session.resume.id !== id) return
      const phone = session.resume.phone
      session.resume = {
        id,
        draft,
        ...(phone?.phone === draft.phoneNumber.replace(/\D/g, '')
          ? { phone }
          : {}),
      }
    },
    restoreAppleOnboarding() {
      const version = generation
      return enqueue(async (): Promise<AppAuthResult | null> => {
        const session = pendingAppleOnboarding
        const validate = deps.apple?.canRestoreOnboarding
        if (!session || !validate || version !== generation) return null
        const valid = await validate(session.token)
        if (version !== generation || pendingAppleOnboarding !== session)
          return null
        if (valid)
          return { status: 'apple-onboarding', onboarding: session.resume }
        pendingAppleOnboarding = undefined
        return { status: 'apple-onboarding-expired' }
      })
    },
    requestAppleOnboarding(
      request: AppleOnboardingRequest,
      signal?: AbortSignal,
    ) {
      const version = generation
      const run = async (): Promise<AppAuthResult> => {
        const session = pendingAppleOnboarding
        const send = deps.apple?.requestOnboarding
        if (!send || version !== generation || signal?.aborted) {
          return { status: 'signed-out' }
        }
        if (!session) {
          if (!appleSignupCompleted)
            return { status: 'apple-onboarding-expired' }
          return {
            status:
              request.operation === 'complete'
                ? 'apple-onboarding-completed'
                : 'cancelled',
          }
        }
        const startedAt = Date.now()
        const result = await send(request, session.token, signal)
        if (version !== generation || signal?.aborted) {
          return { status: 'signed-out' }
        }
        if (pendingAppleOnboarding !== session) return { status: 'cancelled' }
        if (result.status === 'onboarding-response') {
          if (result.httpStatus === 401) {
            pendingAppleOnboarding = undefined
            return { status: 'apple-onboarding-expired' }
          }
          if (
            request.operation === 'issuePhoneChallenge' ||
            request.operation === 'confirmPhoneChallenge' ||
            request.operation === 'complete'
          ) {
            const phone = updateAppleOnboardingPhone(
              session.resume.phone,
              request,
              result,
              startedAt,
              session.resume.draft?.phoneNumber,
            )
            if (phone) session.resume = { ...session.resume, phone }
          }
          return result
        }
        pendingAppleOnboarding = undefined
        appleSignupCompleted = true
        if (!(await saveTokens(result.tokens, version))) {
          return { status: 'signed-out' }
        }
        try {
          return await exchange(result.tokens.accessToken, version)
        } catch {
          // The account and app session already exist even without an exchange code.
          return version === generation
            ? { status: 'apple-onboarding-completed' }
            : { status: 'signed-out' }
        }
      }
      return isAppleOnboardingRead(request.operation) ? run() : enqueue(run)
    },
    restore() {
      if (pendingRestore) return pendingRestore
      const version = generation
      const result = enqueue(async (): Promise<AppAuthResult> => {
        return (
          (await restoreSavedSession(version, 'automatic')) ?? {
            status: 'signed-out',
          }
        )
      }).finally(() => {
        if (pendingRestore === result) pendingRestore = undefined
      })
      pendingRestore = result
      return result
    },
    logout({ accountWithdrawn = false } = {}): Promise<AppAuthResult> {
      cachedAccess = undefined
      generation += 1
      pendingAppleOnboarding = undefined
      appleSignupCompleted = false
      restoreAllowed = false
      pendingRestore = undefined
      pendingLogin?.controller.abort()
      pendingLogin = undefined
      return enqueue(async () => {
        if (!accountWithdrawn) return completeLogout()
        // The confirmed withdrawal has already revoked every server session.
        // Don't require logout with a token the server now explicitly rejects.
        unknownRevocation = false
        const intentSaved = await deps.writeLogoutIntent(true).then(
          () => true,
          () => false,
        )
        const cleanup = await Promise.allSettled([
          deps.clearRefresh(),
          deps.writePendingLogout(null),
        ])
        if (cleanup[0].status === 'fulfilled') refreshForLogout = undefined
        if (cleanup.every(({ status }) => status === 'fulfilled'))
          return { status: 'signed-out' }
        if (!intentSaved && cleanup[0].status === 'rejected')
          throw new Error('App withdrawal cleanup could not be secured')
        return { status: 'logout-unconfirmed' }
      })
    },
  }
}
