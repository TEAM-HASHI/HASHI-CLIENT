export type AppTokens = { accessToken: string; refreshToken: string }
type AppProof = { codeChallenge: string; codeVerifier: string }
type LoginResult =
  | { registered: true; tokens: AppTokens }
  | { registered: false }

export type AppAuthResult =
  | { status: 'exchange'; code: string; codeVerifier: string }
  | {
      status: 'signed-out' | 'cancelled' | 'unregistered' | 'logout-unconfirmed'
    }

export class AppSessionExpired extends Error {}
export class AppSessionRestoreRejected extends Error {}

const KAKAO_LOGIN_TIMEOUT_MS = 120_000
const MAX_REFRESH_LENGTH = 4096

type Dependencies = {
  readRefresh: () => Promise<string | null>
  writeRefresh: (token: string) => Promise<void>
  clearRefresh: () => Promise<void>
  readLogoutIntent: () => Promise<boolean>
  writeLogoutIntent: (pending: boolean) => Promise<void>
  getKakaoAccessToken: (signal: AbortSignal) => Promise<string | null>
  login: (kakaoAccessToken: string) => Promise<LoginResult>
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
  let unknownRevocation = false
  let pendingRestore: Promise<AppAuthResult> | undefined
  let pendingLogin:
    | { result: Promise<AppAuthResult>; controller: AbortController }
    | undefined

  const enqueue = <T>(action: () => Promise<T>) => {
    const result = queue.then(action)
    queue = result.catch(() => undefined)
    return result
  }

  const waitForKakao = async (controller: AbortController) => {
    const { signal } = controller
    let cancel!: () => void
    let timer!: ReturnType<typeof setTimeout>
    const interruption = new Promise<null>((resolve, reject) => {
      cancel = () => resolve(null)
      signal.addEventListener('abort', cancel)
      timer = setTimeout(() => {
        reject(new Error('Kakao login timed out'))
        controller.abort()
      }, KAKAO_LOGIN_TIMEOUT_MS)
    })
    try {
      // Kakao does not expose cancellation. Only the winning result can reach HASHI.
      return await Promise.race([
        interruption,
        deps.getKakaoAccessToken(signal),
      ])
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

  return {
    withAccessToken(action: (accessToken: string) => Promise<unknown>) {
      const version = generation
      return enqueue(async () => {
        if (
          !restoreAllowed ||
          version !== generation ||
          (await deps.readLogoutIntent())
        )
          return false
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
            refreshForLogout = undefined
            await deps.clearRefresh()
          }
          return false
        }
        if (!(await saveTokens(tokens, version))) return false
        await action(tokens.accessToken)
        return version === generation
      })
    },
    login() {
      if (pendingLogin) return pendingLogin.result
      const version = generation
      const controller = new AbortController()
      const result = enqueue(() => restoreSavedSession(version, 'explicit'))
        .then(async (restored): Promise<AppAuthResult> => {
          if (version !== generation) return { status: 'signed-out' }
          if (restored) return restored
          const kakaoAccessToken = await waitForKakao(controller)
          if (version !== generation) return { status: 'signed-out' }
          if (!kakaoAccessToken) return { status: 'cancelled' }
          return enqueue(async () => {
            if (version !== generation) return { status: 'signed-out' }
            const login = await deps.login(kakaoAccessToken)
            if (!login.registered)
              return {
                status: version === generation ? 'unregistered' : 'signed-out',
              }
            if (!(await saveTokens(login.tokens, version)))
              return { status: 'signed-out' }
            return exchange(login.tokens.accessToken, version)
          })
        })
        .finally(() => {
          if (pendingLogin?.result === result) pendingLogin = undefined
        })
      pendingLogin = { result, controller }
      return result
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
