import { describe, expect, it } from 'vitest'
import { AdminApiRequestError } from '@/shared/api/apiResponse'
import {
  getNoticePushError,
  validateNoticePushBody,
} from '@/pages/notices/noticePushForm'

describe('notice push body', () => {
  it.each(['', ' \n ', '가'.repeat(201), '😀'.repeat(101)])(
    'rejects blank or overlong UTF-16 input',
    (body) => expect(validateNoticePushBody(body)).toBeDefined(),
  )
  it.each(['가'.repeat(200), '😀'.repeat(100)])(
    'accepts the server length boundary',
    (body) => expect(validateNoticePushBody(body)).toBeUndefined(),
  )
})

describe('notice push errors', () => {
  it.each([
    [409, 'SUPPORT-014', true, '1분'],
    [409, 'SUPPORT-013', false, '게시된 공지'],
    [404, 'SUPPORT-001', false, '찾을 수 없습니다'],
    [500, 'COMMON-500', false, '서버 오류'],
    [502, 'COMMON-502', true, '이미 접수되었을 수 있습니다'],
    [504, 'COMMON-504', true, '이미 접수되었을 수 있습니다'],
  ] as const)(
    'maps %s/%s to a local recovery message',
    (status, code, wait, text) => {
      const error = new AdminApiRequestError(status, {
        success: false,
        code,
        message: '서버 오류',
        data: null,
        timestamp: '2026-12-14T00:00:00Z',
        path: '/api/v1/admin/notices/7/push',
      })
      const result = getNoticePushError(error)
      expect(result.shouldWait).toBe(wait)
      expect(result.message).toContain(text)
    },
  )
  it('does not treat a lost response as a confirmed rejection', () => {
    const result = getNoticePushError(new TypeError('Failed to fetch'))
    expect(result.shouldWait).toBe(true)
    expect(result.message).toContain('이미 접수되었을 수 있습니다')
  })
})
