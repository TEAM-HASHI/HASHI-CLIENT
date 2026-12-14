import {
  isAppleOnboardingRead,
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
  | {
      status:
        | 'apple-onboarding'
        | 'apple-onboarding-expired'
        | 'apple-onboarding-completed'
    }
  | AppleOnboardingResponse
  | {
      status: 'signed-out' | 'cancelled' | 'unregistered' | 'logout-unconfirmed'
    }

export class AppSessionExpired extends Error {}
export class AppSessionRestoreRejected extends Error {}

const NATIVE_LOGIN_TIMEOUT_MS = 120_000
const MAX_REFRESH_LENGTH = 4096

type Dependencies = {
  readRefresh: () => Promise<string | null>
  writeRefresh: (token: string) => Promise<void>
  clearRefresh: () => Promise<void>
  readLogoutIntent: () => Promise<boolean>
  writeLogoutIntent: (pending: boolean) => Promise<void>
  getKakaoAccessToken: (signal: AbortSignal) => Promise<string | null>
  login: (kakaoAccessToken: string) => Promise<LoginResult>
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
}

export const createAppAuthSession = (deps: Dependencies) => {
  let queue: Promise<unknown> = Promise.resolve()
  let generation = 0
  let restoreAllowed = true
  let refreshForLogout: string | undefined
  let unknownRevocation = false
  let pendingAppleOnboarding: string | undefined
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
    return version === generation
      ? { status: 'exchange', code, codeVerifier }
      : { status: 'signed-out' }
  }

  const saveTokens = async (tokens: AppTokens, version: number) => {
    // Rotation invalidates the persisted token even if SecureStore cannot save its replacement.
    refreshForLogout = tokens.refreshToken
    unknownRevocation = false
    if (version !== generation) return false
    await deps.writeRefresh(tokens.refreshToken)
    if (version !== generation) return false
    // Only explicit login reaches this point while restore is blocked.
    if (!restoreAllowed) await deps.writeLogoutIntent(false)
    if (version === generation) restoreAllowed = true
    return version === generation
  }

  const restoreSavedSession = async (
    version: number,
    mode: 'automatic' | 'explicit',
  ): Promise<AppAuthResult | null> => {
    if (version !== generation) return { status: 'signed-out' }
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
      // Explicit login can replace unreadable state, but must not reuse it.
      restoreAllowed = false
      return null
    }
    if (version !== generation) return { status: 'signed-out' }
    if (refresh === null) return null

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
    refreshForLogout = undefined
    try {
      await deps.clearRefresh()
    } catch (error) {
      if (mode === 'automatic') throw error
      if (version !== generation) return { status: 'signed-out' }
      restoreAllowed = false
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
            if (provider === 'Apple')
              pendingAppleOnboarding = result.onboardingToken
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
    login() {
      return startLogin('Kakao', deps.getKakaoAccessToken, deps.login)
    },
    loginWithApple() {
      const apple = deps.apple
      if (!apple) return Promise.resolve({ status: 'cancelled' } as const)
      return startLogin('Apple', apple.getAuthorizationCode, apple.login)
    },
    restoreAppleOnboarding() {
      const version = generation
      return enqueue(async (): Promise<AppAuthResult | null> => {
        const token = pendingAppleOnboarding
        const validate = deps.apple?.canRestoreOnboarding
        if (!token || !validate || version !== generation) return null
        const valid = await validate(token)
        if (version !== generation || pendingAppleOnboarding !== token)
          return null
        if (valid) return { status: 'apple-onboarding' }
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
        const token = pendingAppleOnboarding
        const send = deps.apple?.requestOnboarding
        if (!send || version !== generation || signal?.aborted) {
          return { status: 'signed-out' }
        }
        if (!token) {
          if (!appleSignupCompleted)
            return { status: 'apple-onboarding-expired' }
          return {
            status:
              request.operation === 'complete'
                ? 'apple-onboarding-completed'
                : 'cancelled',
          }
        }
        const result = await send(request, token, signal)
        if (version !== generation || signal?.aborted) {
          return { status: 'signed-out' }
        }
        if (pendingAppleOnboarding !== token) return { status: 'cancelled' }
        if (result.status === 'onboarding-response') {
          if (result.httpStatus === 401) {
            pendingAppleOnboarding = undefined
            return { status: 'apple-onboarding-expired' }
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
    logout() {
      generation += 1
      pendingAppleOnboarding = undefined
      appleSignupCompleted = false
      restoreAllowed = false
      pendingRestore = undefined
      pendingLogin?.controller.abort()
      pendingLogin = undefined
      return enqueue(async (): Promise<AppAuthResult> => {
        // Persist the restore block before attempting to remove or revoke the token.
        let intentSaved = false
        try {
          await deps.writeLogoutIntent(true)
          intentSaved = true
        } catch {
          // Still attempt both cleanup paths if persisting the block fails.
        }
        let refresh: string | null = refreshForLogout ?? null
        if (!refresh) {
          try {
            refresh = await deps.readRefresh()
          } catch {
            unknownRevocation = true
          }
        }
        const [cleanup, revocation] = await Promise.allSettled([
          (async () => deps.clearRefresh())(),
          (async () => {
            if (refresh) await deps.logout(refresh)
          })(),
        ])
        const revoked =
          revocation.status === 'fulfilled' ||
          revocation.reason instanceof AppSessionExpired
        if (refresh) unknownRevocation = false
        refreshForLogout = revoked ? undefined : (refresh ?? undefined)
        if (
          !intentSaved &&
          cleanup.status === 'rejected' &&
          (!revoked || unknownRevocation)
        ) {
          throw new Error('App logout could not be secured')
        }
        return !unknownRevocation && cleanup.status === 'fulfilled' && revoked
          ? { status: 'signed-out' }
          : { status: 'logout-unconfirmed' }
      })
    },
  }
}
