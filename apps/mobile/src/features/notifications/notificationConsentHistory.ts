interface Dependencies {
  read: () => Promise<string | null>
  write: (value: string) => Promise<void>
}

export const createNotificationConsentHistory = (deps: Dependencies) => ({
  isCompleted: async (installationId: string) =>
    (await deps.read()) === installationId,
  complete: (installationId: string) => deps.write(installationId),
})
