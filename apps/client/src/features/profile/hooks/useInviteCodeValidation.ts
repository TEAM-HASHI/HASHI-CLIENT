import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'

import { checkInviteCode } from '@/features/profile/api/checkInviteCode'
import { PROFILE_AVAILABILITY_DEBOUNCE_MS } from '@/features/profile/hooks/useProfileAvailability'
import { getAuthSessionVersion } from '@/shared/auth/authSession'

export const INVITE_CODE_MAX_LENGTH = 10

// 앞뒤 공백만 제거한다. 대소문자 처리는 서버 기준 미확정이라 그대로 보낸다.
export const useInviteCodeValidation = (rawValue: string) => {
  const value = rawValue.trim()
  const [readyValue, setReadyValue] = useState('')
  const hasValue = value !== ''
  const query = useQuery({
    queryKey: ['user', 'inviteCodeValidation', getAuthSessionVersion(), value],
    queryFn: ({ signal }) => checkInviteCode(value, signal),
    enabled: hasValue && readyValue === value,
    retry: false,
    staleTime: 0,
    gcTime: 0,
    throwOnError: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })

  useEffect(() => {
    if (!hasValue) return
    const timer = setTimeout(
      () => setReadyValue(value),
      PROFILE_AVAILABILITY_DEBOUNCE_MS,
    )
    return () => clearTimeout(timer)
  }, [hasValue, value])

  // 검사 중·검사 실패는 유효/무효 어느 쪽도 아니다(문구 없음, 제출 불가).
  const isChecked =
    hasValue && readyValue === value && query.isSuccess && !query.isFetching
  const isValid = isChecked && query.data
  return {
    inviteCode: value,
    canSubmit: !hasValue || isValid,
    successMessage: isValid ? '확인되었습니다.' : '',
    errorMessage: isChecked && !query.data ? '존재하지 않는 코드 입니다.' : '',
  }
}
