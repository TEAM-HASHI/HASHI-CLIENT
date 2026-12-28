export const notificationQueryKeys = {
  all: ['notifications'] as const,
  session: (version: number) => ['notifications', 'session', version] as const,
  list: (version: number) =>
    [...notificationQueryKeys.session(version), 'list', 10] as const,
  unread: (version: number) =>
    [...notificationQueryKeys.session(version), 'unread'] as const,
}
