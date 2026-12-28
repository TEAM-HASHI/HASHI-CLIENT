import { type SyntheticEvent, useState } from 'react'

import {
  checkIsVerifiablePhoneNumber,
  usePhoneVerification,
} from '@/features/profile/hooks/usePhoneVerification'
import {
  checkIsValidPhoneNumber,
  normalizeDigits,
} from '@/features/profile/utils/profileForm'
import { useProfileForm } from '@/features/profile/hooks/useProfileForm'
import type { MyInfo } from '@/features/user/api/getMyInfo'
import { useProfileAvailability } from '@/features/profile/hooks/useProfileAvailability'
import { useProfileEditMutation } from '@/pages/profileEdit/hooks/useProfileEditMutation'

export const useProfileEditPage = (profile: MyInfo) => {
  const [initial] = useState(() => ({ ...profile }))
  const [phoneEdited, setPhoneEdited] = useState(false)
  const needsVerification =
    profile.phoneVerificationEnabled === true && phoneEdited
  const form = useProfileForm({
    initialValues: {
      ...initial,
      profileImageUrl: initial.profileImageUrl ?? undefined,
    },
    requireChanges: true,
    validatePhoneNumber: (phone) =>
      needsVerification
        ? checkIsVerifiablePhoneNumber(phone)
        : checkIsValidPhoneNumber(phone),
  })
  const phone = normalizeDigits(form.fields.phoneNumber.value)
  const isPhoneFormatValid = checkIsVerifiablePhoneNumber(phone)
  const availability = useProfileAvailability(
    {
      nickname: form.fields.nickname.value,
      phoneNumber: needsVerification && !isPhoneFormatValid ? '' : phone,
      email: form.fields.email.value,
    },
    initial,
  )
  const verification = usePhoneVerification({
    scope: 'member',
    phone,
    enabled: needsVerification,
    canIssue: isPhoneFormatValid && availability.phoneNumber.canSubmit,
  })
  const fields = availability.bindFields(form.fields)
  const mutation = useProfileEditMutation(
    initial,
    form.submit,
    verification.invalidateVerification,
  )
  const canSubmit =
    mutation.isCurrentSession &&
    form.submit.canSubmit &&
    availability.canSubmit &&
    (!needsVerification || verification.verified) &&
    !mutation.isPending

  return {
    form,
    fields: {
      ...fields,
      phoneNumber: {
        ...fields.phoneNumber,
        onValueChange: (value: string) => {
          if (normalizeDigits(value).slice(0, 11) !== phone) {
            setPhoneEdited(true)
            verification.resetVerification()
          }
          fields.phoneNumber.onValueChange(value)
        },
        verification: needsVerification ? verification.controls : undefined,
      },
    },
    canSubmit,
    isSubmitting: mutation.isPending,
    handleBack: mutation.handleBack,
    handleSubmit: (event: SyntheticEvent<HTMLFormElement>) => {
      event.preventDefault()
      if (!canSubmit) return
      const draft = form.submit.createProfileDraft()
      if (draft) mutation.submit(draft)
    },
  }
}
