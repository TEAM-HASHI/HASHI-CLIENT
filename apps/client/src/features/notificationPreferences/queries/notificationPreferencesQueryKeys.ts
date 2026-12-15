export const notificationPreferencesQueryKeys = {
  device: () => ['notification-device'] as const,
  writes: () => ['notification-preferences-write'] as const,
  settings: (installationId: string | null) =>
    ['notification-preferences', installationId] as const,
}
