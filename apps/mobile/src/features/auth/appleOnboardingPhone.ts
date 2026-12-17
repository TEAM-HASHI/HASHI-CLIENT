import type {
  AppleOnboardingPhone,
  AppleOnboardingRequest,
  AppleOnboardingResponse,
} from '@hashi/mobile-webview-protocol/auth'

export const updateAppleOnboardingPhone = (
  current: AppleOnboardingPhone | undefined,
  request: AppleOnboardingRequest,
  response: AppleOnboardingResponse,
  startedAt: number,
  draftPhone?: string,
): AppleOnboardingPhone | undefined => {
  const { phone, challengeId } = request.body
  if (
    typeof phone !== 'string' ||
    (draftPhone !== undefined && phone !== draftPhone.replace(/\D/g, '')) ||
    !response.body ||
    typeof response.body !== 'object'
  )
    return current

  const envelope = response.body as Record<string, unknown>
  const matchingChallenge =
    request.operation === 'confirmPhoneChallenge' &&
    current &&
    'challengeId' in current &&
    current.challengeId === challengeId &&
    current.phone === phone
  const rejectedSignupPhone =
    request.operation === 'complete' &&
    current?.phase === 'verified' &&
    current.phone === phone &&
    envelope.code === 'USER-020'
  if (
    rejectedSignupPhone ||
    (matchingChallenge &&
      (envelope.code === 'USER-020' || envelope.code === 'USER-021'))
  )
    return { phase: 'expired', phone }
  if (
    response.httpStatus < 200 ||
    response.httpStatus >= 300 ||
    envelope.success !== true ||
    !envelope.data ||
    typeof envelope.data !== 'object'
  )
    return current
  const data = envelope.data as Record<string, unknown>

  if (
    request.operation === 'issuePhoneChallenge' &&
    typeof data.challengeId === 'string' &&
    typeof data.expiresInSeconds === 'number' &&
    Number.isSafeInteger(data.expiresInSeconds) &&
    data.expiresInSeconds > 0
  ) {
    const expiresAt = startedAt + data.expiresInSeconds * 1000
    if (Number.isSafeInteger(expiresAt))
      return {
        phase: 'issued',
        phone,
        challengeId: data.challengeId,
        expiresAt,
      }
  }
  if (matchingChallenge && typeof data.verified === 'boolean') {
    return data.verified
      ? { phase: 'verified', phone }
      : { ...current, phase: 'unconfirmed' }
  }
  return current
}
