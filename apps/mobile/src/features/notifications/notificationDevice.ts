import type {
  NotificationDeviceState,
  NotificationPermission,
} from '@hashi/mobile-webview-protocol/notifications'
import type {
  DevicePlatform,
  DeviceRegistration,
} from './notificationDeviceApi'

export class NotificationRegistrationError extends Error {
  readonly state: NotificationDeviceState
  constructor(state: NotificationDeviceState, cause: unknown) {
    super('Notification device registration failed', { cause })
    this.state = { ...state, registered: false }
  }
}

type Dependencies = {
  platform: DevicePlatform
  configured: boolean
  isRegistrationAllowed?: () => Promise<boolean>
  getId: () => Promise<string>
  getPermission: () => Promise<{
    status: NotificationPermission
    canAskAgain: boolean
  }>
  requestPermission: () => Promise<unknown>
  getToken: () => Promise<string>
  openSettings: () => Promise<unknown>
  register: (
    id: string,
    body: DeviceRegistration,
    accessToken?: string,
  ) => Promise<unknown>
}

export const createNotificationDevice = (deps: Dependencies) => {
  let snapshot: NotificationDeviceState | null = null
  let queue: Promise<unknown> = Promise.resolve()
  let generation = 0
  let paused = false
  const canRefresh = async (version: number) => {
    if (paused || version !== generation) return false
    const allowed = (await deps.isRegistrationAllowed?.()) ?? true
    if (allowed && !paused && version === generation) return true
    if (snapshot) snapshot = { ...snapshot, registered: false }
    return false
  }
  const enqueue = <T>(action: () => Promise<T>) => {
    const result = queue.then(action)
    queue = result.catch(() => undefined)
    return result
  }
  const readToken = async () => {
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      return await Promise.race([
        deps.getToken(),
        new Promise<never>((_resolve, reject) => {
          timer = setTimeout(
            () => reject(new Error('FCM token lookup timed out')),
            10_000,
          )
        }),
      ])
    } finally {
      clearTimeout(timer)
    }
  }
  const refresh = async (accessToken?: string, version = generation) => {
    if (!(await canRefresh(version))) return null
    const [installationId, permission] = await Promise.all([
      deps.getId(),
      deps.getPermission(),
    ])
    const token =
      deps.configured && permission.status === 'granted'
        ? await readToken().catch(() => undefined)
        : undefined
    if (!(await canRefresh(version))) return null
    snapshot = {
      installationId,
      platform: deps.platform,
      permission: permission.status,
      canAskAgain: permission.canAskAgain,
      configured: deps.configured,
      tokenAvailable: !!token,
      registered: false,
    }
    try {
      await deps.register(
        installationId,
        { platform: deps.platform, ...(token ? { pushToken: token } : {}) },
        accessToken,
      )
    } catch (cause) {
      throw new NotificationRegistrationError(snapshot, cause)
    }
    if (!paused && version === generation)
      snapshot = { ...snapshot, registered: true }
    return snapshot
  }
  return {
    getSnapshot: () => snapshot,
    refresh: () => {
      const version = generation
      return enqueue(() => refresh(undefined, version))
    },
    bind: (accessToken: string) => {
      const version = generation
      return enqueue(() => refresh(accessToken, version))
    },
    requestPermission: async (
      refreshCurrent?: () => Promise<NotificationDeviceState | null>,
    ) => {
      const version = generation
      if (!(await canRefresh(version))) return null
      // A system permission prompt may remain open indefinitely; it is not a write.
      await deps.requestPermission()
      if (paused || version !== generation) return null
      if (refreshCurrent) return refreshCurrent()
      return enqueue(() => refresh(undefined, version))
    },
    openSettings: () => deps.openSettings(),
    prepareLogout: () => {
      generation += 1
      paused = true
      if (snapshot) snapshot = { ...snapshot, registered: false }
      return queue.then(() => undefined)
    },
    finishLogout: () => {
      paused = false
    },
  }
}
