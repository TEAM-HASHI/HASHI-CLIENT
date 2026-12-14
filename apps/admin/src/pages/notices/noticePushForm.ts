import { AdminApiRequestError } from '@/shared/api/apiResponse'

export const NOTICE_PUSH_BODY_MAX_LENGTH = 200

export const validateNoticePushBody = (body: string): string | undefined => {
  if (!body.trim()) return '푸시 본문을 입력해주세요.'
  if (body.length > NOTICE_PUSH_BODY_MAX_LENGTH)
    return '푸시 본문은 200자 이하여야 합니다.'
}

export const getNoticePushError = (error: unknown) => {
  if (!(error instanceof AdminApiRequestError)) {
    return {
      message:
        '푸시 발송 요청 결과를 확인하지 못했습니다. 이미 접수되었을 수 있습니다. 1분 뒤 확인 후 다시 요청해주세요.',
      shouldWait: true,
    }
  }
  const code = error.responseBody?.code
  if (error.status === 409 && code === 'SUPPORT-014')
    return {
      message:
        '방금 푸시 발송을 요청한 공지입니다. 1분 뒤에 다시 시도해주세요.',
      shouldWait: true,
    }
  if (error.status === 409 && code === 'SUPPORT-013')
    return {
      message:
        '게시된 공지만 푸시를 보낼 수 있습니다. 공지 상태를 다시 확인해주세요.',
      shouldWait: false,
    }
  if (error.status === 404)
    return {
      message: '공지사항을 찾을 수 없습니다. 목록에서 다시 확인해주세요.',
      shouldWait: false,
    }
  return { message: error.message, shouldWait: false }
}
