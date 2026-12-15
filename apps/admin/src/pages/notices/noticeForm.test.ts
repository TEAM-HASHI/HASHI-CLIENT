import { describe, expect, it } from 'vitest'
import { createNoticeDraft, validateNotice } from '@/pages/notices/noticeForm'

describe('notice input contract', () => {
  it('preserves mixed formatting, line breaks and attachment order when editing', () => {
    const notice = {
      title: '기존 공지',
      body: [
        {
          type: 'PARAGRAPH' as const,
          items: [
            [
              { text: '첫 줄\n', bold: true },
              { text: '자세히', href: '/terms' },
            ],
          ],
        },
      ],
      images: [{ assetId: 'second' }, { assetId: 'first' }],
    }
    expect(createNoticeDraft(notice)).toEqual({
      type: 'NOTICE',
      title: '기존 공지',
      body: notice.body,
      imageAssetIds: ['second', 'first'],
    })
    expect(validateNotice(createNoticeDraft(notice))).toBeUndefined()
  })

  it.each([
    'javascript:alert(1)',
    '//other.example',
    '/\\other.example',
    'https://user:pass@example.com',
    '/path with space',
  ])('rejects unsafe links without rewriting the draft: %s', (href) => {
    const draft = {
      type: 'NOTICE' as const,
      title: '공지',
      body: [{ type: 'PARAGRAPH' as const, items: [[{ text: '링크', href }]] }],
      imageAssetIds: [],
    }
    expect(validateNotice(draft)).toMatch(/링크/)
    expect(draft.body[0].items[0][0].href).toBe(href)
  })

  it('rejects blank-only content and duplicate attachments before saving', () => {
    const draft = createNoticeDraft()
    draft.title = '공지'
    draft.body[0].items = [[{ text: '  \n' }]]
    expect(validateNotice(draft)).toMatch(/본문/)
    draft.body[0].items = [[{ text: '내용' }]]
    draft.imageAssetIds = ['same', 'same']
    expect(validateNotice(draft)).toMatch(/이미지/)
  })
})

it.each(['NOTICE', 'EVENT', 'UPDATE'] as const)(
  'preserves the %s type while editing',
  (type) => {
    const draft = createNoticeDraft({
      type,
      title: '공지',
      body: [{ type: 'PARAGRAPH', items: [[{ text: '내용' }]] }],
    })
    expect(draft.type).toBe(type)
    expect(validateNotice(draft)).toBeUndefined()
  },
)

it('blocks unknown types instead of silently replacing them', () => {
  const draft = createNoticeDraft()
  draft.title = '제목'
  draft.body[0].items = [[{ text: '내용' }]]
  expect(
    validateNotice({ ...draft, type: 'OTHER' as typeof draft.type }),
  ).toMatch(/유형/)
})
