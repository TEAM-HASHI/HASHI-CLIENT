export const noticeQueryKeys = {
  all: ['notices'] as const,
  session: (sessionVersion: number) =>
    [...noticeQueryKeys.all, 'session', sessionVersion] as const,
  infiniteList: (sessionVersion: number) =>
    [
      ...noticeQueryKeys.all,
      'session',
      sessionVersion,
      'infiniteList',
    ] as const,
  detail: (noticeId: number | null, sessionVersion: number) =>
    [
      ...noticeQueryKeys.all,
      'session',
      sessionVersion,
      'detail',
      noticeId,
    ] as const,
}
