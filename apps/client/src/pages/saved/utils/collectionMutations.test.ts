import { describe, expect, it } from 'vitest'
import {
  isDuplicateCollectionName,
  normalizeCollectionDraft,
  validateCollectionFields,
} from '@/pages/saved/utils/collectionMutations'

const draft = {
  name: '여행',
  description: '',
  color: 'red' as const,
  isPublic: true,
}

describe('컬렉션 입력 검증', () => {
  it.each(['\u00a0', '\u3000', '\u0085', '\u001c'])(
    '서버 기준 경계 공백 %j만 제거한다',
    (space) => {
      expect(
        normalizeCollectionDraft({
          ...draft,
          name: `${space}새  여행${space}`,
          description: `${space}첫 줄\r\n둘째  줄${space}`,
        }),
      ).toMatchObject({ name: '새  여행', description: '첫 줄 둘째  줄' })
      expect(validateCollectionFields({ ...draft, name: space })).toBe('name')
    },
  )

  it('서버가 공백으로 취급하지 않는 BOM은 보존한다', () => {
    expect(
      normalizeCollectionDraft({ ...draft, name: '\ufeff여행\ufeff' }).name,
    ).toBe('\ufeff여행\ufeff')
  })

  it('길이는 경계 공백 제거 전에 검증하고 줄바꿈은 한 글자 공백으로 센다', () => {
    expect(
      validateCollectionFields({ ...draft, name: ' ' + '가'.repeat(20) }),
    ).toBe('nameLength')
    const description = '가'.repeat(14) + '\r\n' + '나'.repeat(15)
    expect(validateCollectionFields({ ...draft, description })).toBeNull()
    expect(
      validateCollectionFields({ ...draft, description: ' ' + description }),
    ).toBe('descriptionLength')
  })

  it('서버와 같은 공백 규칙으로 중복을 판정하고 수정 중인 항목은 제외한다', () => {
    const collections = [{ id: '8', name: '여행' }]
    expect(
      isDuplicateCollectionName({ ...draft, name: '\u0085여행 ' }, collections),
    ).toBe(true)
    expect(isDuplicateCollectionName(draft, collections, '8')).toBe(false)
    expect(validateCollectionFields({ ...draft, color: null })).toBe('color')
  })
})
