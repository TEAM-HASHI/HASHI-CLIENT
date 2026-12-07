import { act, cleanup, renderHook } from '@testing-library/react'
import { StrictMode } from 'react'
import { afterEach, expect, it, vi } from 'vitest'

import { RECENT_SEARCH_KEYWORDS_STORAGE_KEY } from '@/pages/search/constants/searchFilters'
import { useRecentSearchKeywords } from '@/pages/search/hooks/useRecentSearchKeywords'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  localStorage.clear()
})

it('persists each operation once in Strict Mode without losing batched additions', () => {
  localStorage.setItem(RECENT_SEARCH_KEYWORDS_STORAGE_KEY, '["스시"]')
  const persist = vi.spyOn(Storage.prototype, 'setItem')
  const { result } = renderHook(useRecentSearchKeywords, {
    wrapper: StrictMode,
  })
  expect(persist).not.toHaveBeenCalled()

  act(() => {
    result.current.saveRecentSearchKeyword('라멘')
    result.current.saveRecentSearchKeyword('돈카츠')
  })
  expect(result.current.recentSearchKeywords).toEqual([
    '돈카츠',
    '라멘',
    '스시',
  ])
  expect(persist).toHaveBeenCalledTimes(2)
  expect(persist).toHaveBeenLastCalledWith(
    RECENT_SEARCH_KEYWORDS_STORAGE_KEY,
    '["돈카츠","라멘","스시"]',
  )

  persist.mockClear()
  act(() => result.current.removeRecentSearchKeyword('라멘'))
  expect(persist).toHaveBeenCalledTimes(1)
  expect(persist).toHaveBeenLastCalledWith(
    RECENT_SEARCH_KEYWORDS_STORAGE_KEY,
    '["돈카츠","스시"]',
  )

  persist.mockClear()
  act(() => result.current.clearRecentSearchKeywords())
  expect(result.current.recentSearchKeywords).toEqual([])
  expect(persist).toHaveBeenCalledExactlyOnceWith(
    RECENT_SEARCH_KEYWORDS_STORAGE_KEY,
    '[]',
  )
})

it('stores a keyword before leaving the search screen', () => {
  const { result, unmount } = renderHook(useRecentSearchKeywords)

  act(() => {
    result.current.saveRecentSearchKeyword('라멘')
    unmount()
  })

  expect(localStorage.getItem(RECENT_SEARCH_KEYWORDS_STORAGE_KEY)).toBe(
    '["라멘"]',
  )
})
