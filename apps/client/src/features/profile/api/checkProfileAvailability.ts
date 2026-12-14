import { requestOnboardingPreparation } from '@/features/auth/api/appleOnboarding'

export type AvailabilityField = 'nickname' | 'phone' | 'email'

interface FieldAvailability {
  available: boolean
  message?: string
}

export const checkProfileAvailability = async (
  field: AvailabilityField,
  value: string,
  signal: AbortSignal,
): Promise<FieldAvailability> => {
  const data = await requestOnboardingPreparation<
    Partial<Record<AvailabilityField, FieldAvailability>>
  >('availability', { [field]: value }, signal)
  const result = data?.[field]
  if (
    typeof result?.available !== 'boolean' ||
    (!result.available && !result.message)
  ) {
    throw new Error('Invalid profile availability response')
  }
  return result
}
