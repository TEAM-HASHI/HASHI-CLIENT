import { useLayoutEffect, useState, type SyntheticEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'

import { useProfileForm } from '@/features/profile/hooks/useProfileForm'
import { useInviteCodeValidation } from '@/features/profile/hooks/useInviteCodeValidation'
import { useProfileAvailability } from '@/features/profile/hooks/useProfileAvailability'
import { normalizeDigits } from '@/features/profile/utils/profileForm'
import {
  checkIsVerifiablePhoneNumber,
  usePhoneVerification,
} from '@/features/profile/hooks/usePhoneVerification'
import { useProfileNewMutation } from '@/pages/profileNew/hooks/useProfileNewMutation'
import { useUploadedProfileImageKey } from '@/pages/profileNew/hooks/useUploadedProfileImageKey'
import { getAllowedProfileNewRedirectPath } from '@/pages/profileNew/utils/profileNewRedirect'
import { isApiError } from '@/shared/api/apiError'
import { saveAppleOnboardingDraft } from '@/shared/auth/appAuthChannel'
import {
  getAppleOnboardingResume,
  getAuthSessionVersion,
} from '@/shared/auth/authSession'

export const PROFILE_NEW_FORM_ID = 'profile-new-form'

export const useProfileNewPage = () => {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { getUploadedProfileImageKey } = useUploadedProfileImageKey()
  const [onboarding] = useState(getAppleOnboardingResume)
  const phoneVerificationEnabled =
    import.meta.env.VITE_ONBOARDING_PHONE_VERIFICATION_ENABLED === 'true'
  const form = useProfileForm({
    initialValues: onboarding?.draft,
    validatePhoneNumber: phoneVerificationEnabled
      ? checkIsVerifiablePhoneNumber
      : undefined,
  })
  const phone = normalizeDigits(form.fields.phoneNumber.value)
  const isPhoneFormatValid = checkIsVerifiablePhoneNumber(phone)
  const [inviteCodeInput, setInviteCodeInput] = useState(
    () => onboarding?.draft?.inviteCode ?? '',
  )
  const {
    nickname: { value: nickname },
    birthDate: { value: birthDate },
    phoneNumber: { value: phoneNumber },
    englishName: { value: englishName },
    email: { value: email },
  } = form.fields
  useLayoutEffect(() => {
    if (!onboarding || getAppleOnboardingResume() !== onboarding) return
    saveAppleOnboardingDraft(onboarding.id, {
      nickname,
      birthDate,
      phoneNumber,
      englishName,
      email,
      inviteCode: inviteCodeInput,
    })
  }, [
    onboarding,
    nickname,
    birthDate,
    phoneNumber,
    englishName,
    email,
    inviteCodeInput,
  ])
  const inviteCode = useInviteCodeValidation(inviteCodeInput)
  const availability = useProfileAvailability({
    nickname: form.fields.nickname.value,
    phoneNumber: phoneVerificationEnabled && !isPhoneFormatValid ? '' : phone,
    email: form.fields.email.value,
  })

  const verification = usePhoneVerification({
    scope: 'onboarding',
    phone,
    enabled: phoneVerificationEnabled,
    canIssue: isPhoneFormatValid && availability.phoneNumber.canSubmit,
    restoredPhone: onboarding?.phone,
  })
  const fields = availability.bindFields(form.fields)

  const handleBackClick = () => {
    navigate(-1)
  }

  const profileNewMutation = useProfileNewMutation({
    getRedirectPath: () =>
      getAllowedProfileNewRedirectPath(searchParams.get('redirectTo')),
    getUploadedProfileImageKey,
    navigateTo: navigate,
    setFieldError: (...args) => form.submit.setFieldError(...args),
    setFormError: (message) => form.submit.setFormError(message),
  })
  const isSubmitting = profileNewMutation.isPending
  const canSubmit =
    form.submit.canSubmit &&
    availability.canSubmit &&
    inviteCode.canSubmit &&
    (!phoneVerificationEnabled || verification.verified) &&
    !isSubmitting

  const handleSubmit = async (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!canSubmit) return

    const profileDraft = form.submit.createProfileDraft()

    if (!profileDraft) {
      return
    }

    const sessionVersion = getAuthSessionVersion()
    await profileNewMutation
      .mutateAsync({
        ...profileDraft,
        inviteCode: inviteCode.inviteCode,
      })
      .catch((error: unknown) => {
        if (
          phoneVerificationEnabled &&
          getAuthSessionVersion() === sessionVersion &&
          isApiError(error) &&
          error.code === 'USER-020'
        ) {
          verification.invalidateVerification()
          form.submit.setFormError('')
        }
      })
  }

  return {
    form,
    fields: {
      ...fields,
      phoneNumber: {
        ...fields.phoneNumber,
        onValueChange: (value: string) => {
          if (
            phoneVerificationEnabled &&
            normalizeDigits(value).slice(0, 11) !== phone
          ) {
            verification.resetVerification()
          }
          fields.phoneNumber.onValueChange(value)
        },
        verification: phoneVerificationEnabled
          ? verification.controls
          : undefined,
      },
      inviteCode: {
        value: inviteCodeInput,
        onValueChange: setInviteCodeInput,
        errorMessage: inviteCode.errorMessage,
        successMessage: inviteCode.successMessage,
      },
    },
    canSubmit,
    formId: PROFILE_NEW_FORM_ID,
    handleBackClick,
    handleSubmit,
    isSubmitting,
  }
}
