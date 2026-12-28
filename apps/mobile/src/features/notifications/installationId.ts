export const isInstallationId = (value: unknown): value is string =>
  typeof value === 'string' &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  )

type Dependencies = {
  read: () => Promise<string | null>
  write: (value: string) => Promise<void>
  randomUUID: () => string
  installationTime: () => Promise<number>
}

export const createInstallationIdStore = (deps: Dependencies) => {
  let pending: Promise<string> | undefined
  const initialize = async () => {
    const installedAt = await deps.installationTime()
    if (!Number.isFinite(installedAt) || installedAt <= 0)
      throw new Error('Installation time unavailable')
    const saved = await deps.read()
    if (saved) {
      try {
        const value: unknown = JSON.parse(saved)
        if (
          typeof value === 'object' &&
          value !== null &&
          'id' in value &&
          isInstallationId(value.id) &&
          'installedAt' in value &&
          value.installedAt === installedAt
        )
          return value.id
      } catch {
        /* Replace corrupt local metadata with a new random identifier. */
      }
    }
    const id = deps.randomUUID()
    if (!isInstallationId(id))
      throw new Error('Invalid generated installation ID')
    await deps.write(JSON.stringify({ id, installedAt }))
    return id
  }
  return {
    get() {
      pending ??= initialize().catch((error: unknown) => {
        pending = undefined
        throw error
      })
      return pending
    },
  }
}
