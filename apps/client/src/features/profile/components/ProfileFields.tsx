import { Button, InputField } from '@hashi/hds-ui'

import { FieldError } from '@/features/profile/components/FieldError'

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
    phoneNumber: ProfileFieldState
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
              fields.phoneNumber.errorMessage
                ? 'profile-phone-error'
                : undefined
            }
            autoComplete="tel"
            className={PROFILE_INPUT_CLASS_NAME}
            disabled={disabled}
            inputMode="tel"
            aria-invalid={Boolean(fields.phoneNumber.errorMessage)}
            label="연락처"
            maxLength={13}
            onBlur={fields.phoneNumber.onBlur}
            onChange={(event) => {
              fields.phoneNumber.onValueChange(event.target.value)
            }}
            placeholder="010-0000-0000"
            value={fields.phoneNumber.value}
          />
          <Button
            className="disabled:bg-warm-gray-300 disabled:text-warm-gray-50 h-11.25 rounded-[10px] px-2.75"
            disabled
            size="lg"
            width="full"
          >
            인증하기
          </Button>
        </div>
        <FieldError
          id="profile-phone-error"
          message={fields.phoneNumber.errorMessage}
        />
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
            aria-describedby={
              fields.inviteCode.errorMessage
                ? 'profile-invite-code-error'
                : fields.inviteCode.successMessage
                  ? 'profile-invite-code-success'
                  : undefined
            }
            aria-invalid={Boolean(fields.inviteCode.errorMessage)}
            autoCapitalize="none"
            autoComplete="off"
            className={PROFILE_INPUT_CLASS_NAME}
            disabled={disabled || fields.inviteCode.disabled}
            label="초대자 코드 (선택)"
            onBlur={fields.inviteCode.onBlur}
            onChange={(event) => {
              fields.inviteCode?.onValueChange(event.target.value)
            }}
            placeholder="초대자 코드를 입력해주세요."
            value={fields.inviteCode.value}
          />
          <FieldError
            id="profile-invite-code-error"
            message={fields.inviteCode.errorMessage}
          />
          {!fields.inviteCode.errorMessage &&
          fields.inviteCode.successMessage ? (
            <p
              className="typo-body-7 text-success mt-2"
              id="profile-invite-code-success"
              role="status"
            >
              {fields.inviteCode.successMessage}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
