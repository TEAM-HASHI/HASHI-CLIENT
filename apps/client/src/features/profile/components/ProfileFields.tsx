import { Button, InputField } from '@hashi/hds-ui'

import { FieldError } from '@/features/profile/components/FieldError'
import { INVITE_CODE_MAX_LENGTH } from '@/features/profile/hooks/useInviteCodeValidation'
import { cn } from '@/shared/utils'

const PROFILE_ENGLISH_NAME_MAX_LENGTH = 20
const PROFILE_INPUT_CLASS_NAME =
  'border-0 bg-primary-100 px-3 [&>input:not(:disabled)]:text-primary-200 [&:has(>input:focus-visible)]:outline-none'

interface ProfileFieldState {
  disabled?: boolean
  value: string
  onValueChange: (value: string) => void
  onBlur?: () => void
  errorMessage?: string
}

interface ProfileFieldsProps {
  disabled?: boolean
  fields: {
    nickname: ProfileFieldState
    birthDate: ProfileFieldState
    phoneNumber: ProfileFieldState & {
      verification?: {
        label: string
        message: string
        isError: boolean
        verified: boolean
        disabled: boolean
        isPending: boolean
        smsHref?: string
        onPress: () => void
      }
    }
    englishName: Omit<ProfileFieldState, 'onBlur'>
    email: ProfileFieldState
    // 온보딩(프로필 생성)에서만 전달한다.
    inviteCode?: ProfileFieldState & { successMessage?: string }
  }
}

export const ProfileFields = ({
  disabled = false,
  fields,
}: ProfileFieldsProps) => {
  const { verification, errorMessage: phoneError } = fields.phoneNumber
  const phoneMessage = phoneError || verification?.message
  const phoneMessageIsError = Boolean(phoneError || verification?.isError)

  return (
    <div className="flex flex-col gap-5">
      <div>
        <InputField
          aria-invalid={Boolean(fields.nickname.errorMessage)}
          aria-describedby={
            fields.nickname.errorMessage ? 'profile-nickname-error' : undefined
          }
          autoComplete="nickname"
          className={PROFILE_INPUT_CLASS_NAME}
          disabled={disabled}
          label="닉네임"
          maxLength={50}
          onBlur={fields.nickname.onBlur}
          onChange={(event) => {
            fields.nickname.onValueChange(event.target.value)
          }}
          placeholder="닉네임을 입력해주세요."
          value={fields.nickname.value}
        />
        <FieldError
          id="profile-nickname-error"
          message={fields.nickname.errorMessage}
        />
      </div>

      <div>
        <InputField
          aria-invalid={Boolean(fields.englishName.errorMessage)}
          aria-describedby={
            fields.englishName.errorMessage
              ? 'profile-english-name-error'
              : undefined
          }
          autoComplete="name"
          className={PROFILE_INPUT_CLASS_NAME}
          disabled={disabled || fields.englishName.disabled}
          label="영문 이름 (선택)"
          maxLength={PROFILE_ENGLISH_NAME_MAX_LENGTH}
          onChange={(event) => {
            fields.englishName.onValueChange(event.target.value)
          }}
          placeholder="영문 이름을 입력해주세요."
          value={fields.englishName.value}
        />
        <FieldError
          id="profile-english-name-error"
          message={fields.englishName.errorMessage}
        />
      </div>

      <div>
        <div className="grid grid-cols-[minmax(0,1fr)_89px] items-end gap-1.75">
          <InputField
            aria-describedby={
              phoneMessage ? 'profile-phone-message' : undefined
            }
            autoComplete="tel"
            className={PROFILE_INPUT_CLASS_NAME}
            disabled={disabled}
            inputMode="tel"
            aria-invalid={Boolean(fields.phoneNumber.errorMessage)}
            label="휴대폰 번호"
            maxLength={13}
            onBlur={fields.phoneNumber.onBlur}
            onChange={(event) => {
              fields.phoneNumber.onValueChange(event.target.value)
            }}
            placeholder="010-0000-0000"
            value={fields.phoneNumber.value}
          />
          <Button
            className={cn(
              'h-11.25 rounded-[10px] px-2.75',
              verification?.verified
                ? 'disabled:bg-primary-100 disabled:text-success'
                : 'disabled:bg-warm-gray-300 disabled:text-warm-gray-50',
            )}
            disabled={disabled || !verification || verification.disabled}
            loading={verification?.isPending}
            onClick={verification?.onPress}
            size="lg"
            type="button"
            width="full"
          >
            {verification?.label ?? '인증하기'}
          </Button>
        </div>
        {phoneMessageIsError ? (
          <FieldError id="profile-phone-message" message={phoneMessage} />
        ) : phoneMessage ? (
          <p
            className={
              verification?.verified
                ? 'typo-body-7 text-success mt-2'
                : 'typo-body-7 text-primary-200 mt-2'
            }
            id="profile-phone-message"
            role="status"
          >
            {phoneMessage}
          </p>
        ) : null}
        {verification?.smsHref && !disabled ? (
          <a
            className="typo-body-7 text-primary-200 mt-2 inline-block underline"
            href={verification.smsHref}
          >
            문자 앱 다시 열기
          </a>
        ) : null}
      </div>

      <div>
        <InputField
          aria-describedby={
            fields.email.errorMessage ? 'profile-email-error' : undefined
          }
          autoComplete="email"
          className={PROFILE_INPUT_CLASS_NAME}
          disabled={disabled}
          inputMode="email"
          aria-invalid={Boolean(fields.email.errorMessage)}
          label="이메일"
          maxLength={255}
          onBlur={fields.email.onBlur}
          onChange={(event) => {
            fields.email.onValueChange(event.target.value)
          }}
          placeholder="이메일을 입력해주세요."
          type="email"
          value={fields.email.value}
        />
        <FieldError
          id="profile-email-error"
          message={fields.email.errorMessage}
        />
      </div>

      <div>
        <InputField
          aria-describedby={
            fields.birthDate.errorMessage
              ? 'profile-birth-date-error'
              : undefined
          }
          className={PROFILE_INPUT_CLASS_NAME}
          inputMode="numeric"
          aria-invalid={Boolean(fields.birthDate.errorMessage)}
          disabled={disabled}
          label="생년월일"
          maxLength={10}
          onBlur={fields.birthDate.onBlur}
          onChange={(event) => {
            fields.birthDate.onValueChange(event.target.value)
          }}
          placeholder="YYYY/MM/DD"
          value={fields.birthDate.value}
        />
        <FieldError
          id="profile-birth-date-error"
          message={fields.birthDate.errorMessage}
        />
      </div>

      {fields.inviteCode ? (
        <div>
          <InputField
            aria-describedby="profile-invite-code-message"
            aria-invalid={Boolean(fields.inviteCode.errorMessage)}
            autoCapitalize="none"
            autoComplete="off"
            className={PROFILE_INPUT_CLASS_NAME}
            disabled={disabled || fields.inviteCode.disabled}
            label="초대자 코드 (선택)"
            maxLength={INVITE_CODE_MAX_LENGTH}
            onBlur={fields.inviteCode.onBlur}
            onChange={(event) => {
              fields.inviteCode?.onValueChange(event.target.value)
            }}
            placeholder="초대자 코드를 입력해주세요."
            value={fields.inviteCode.value}
          />
          <p
            aria-live="polite"
            className={`typo-body-7 mt-2 empty:mt-0 ${fields.inviteCode.errorMessage ? 'text-error' : 'text-success'}`}
            id="profile-invite-code-message"
            role="status"
          >
            {fields.inviteCode.errorMessage || fields.inviteCode.successMessage}
          </p>
        </div>
      ) : null}
    </div>
  )
}
