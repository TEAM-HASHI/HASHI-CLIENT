export const reservationAlternativesQueryKeys = {
  all: ['reservationAlternatives'] as const,
  detail: (reservationId: number) =>
    [...reservationAlternativesQueryKeys.all, reservationId] as const,
}
