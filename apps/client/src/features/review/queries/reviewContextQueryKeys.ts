export const reviewContextQueryKeys = {
  all: ['reviewNew'] as const,
  contexts: () => [...reviewContextQueryKeys.all, 'context'] as const,
  context: (reservationId: number) =>
    [...reviewContextQueryKeys.contexts(), reservationId] as const,
}
