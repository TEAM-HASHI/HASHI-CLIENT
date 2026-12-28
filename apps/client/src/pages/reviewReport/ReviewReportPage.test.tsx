import '@testing-library/jest-dom/vitest'
import { QueryClientProvider, useInfiniteQuery } from '@tanstack/react-query'
import { ToastRegion, toastQueue } from '@hashi/hds-ui'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'
import { createRef } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { RestaurantReviewSection } from '@/features/restaurantDetail/components/RestaurantReviewSection'
import { getRestaurantReviews } from '@/features/restaurantDetail/api/getRestaurantReviews'
import { restaurantReviewsInfiniteQueryOptions } from '@/features/restaurantDetail/queries/restaurantDetailQueryOptions'
import { createQueryClient } from '@/shared/lib/queryClient'
import { ApiError } from '@/shared/api/apiError'
import { request } from '@/shared/api/request'
import { getAuthSessionVersion } from '@/shared/auth/authSession'
import { ReviewReportPage } from '@/pages/reviewReport/ReviewReportPage'

const { auth, startKakaoOAuth } = vi.hoisted(() => ({
  auth: { isAuthenticated: true },
  startKakaoOAuth: vi.fn(),
}))
vi.mock('@/features/auth/hooks/useKakaoOAuthStart', () => ({
  useKakaoOAuthStart: () => ({ startKakaoOAuth }),
}))

vi.mock('@/shared/hooks/useAuthStatus', () => ({
  useAuthStatus: () => auth,
}))

vi.mock('@/shared/api/request', () => ({ request: vi.fn() }))
vi.mock('@/features/restaurantDetail/api/getRestaurantReviews', () => ({
  getRestaurantReviews: vi.fn(),
}))

const renderFlow = (status: 'available' | 'reported' | 'own' = 'available') => {
  const client = createQueryClient()
  let page = {
    averageRating: 3.8,
    reviewCount: 1,
    reviews: [
      {
        reviewId: 1,
        reviewerNickname: '리뷰 작성자',
        rating: 5,
        content: '테스트 리뷰',
        mine: status === 'own',
        reported: status === 'reported',
      },
    ],
    hasNext: false,
  }
  const options = restaurantReviewsInfiniteQueryOptions({
    restaurantId: 9,
    sort: 'latest',
    size: 5,
    sessionVersion: getAuthSessionVersion(),
  })
  client.setQueryData(options.queryKey, {
    pages: [page],
    pageParams: [undefined],
  })
  vi.mocked(getRestaurantReviews).mockImplementation(async () => page)
  const apiRequest = vi.mocked(request)
  apiRequest.mockReset().mockImplementation(async (path) => {
    if (path.endsWith('author-blocks')) {
      page = { ...page, reviews: [] }
      return { hiddenReviewIds: [1] }
    }
    page = {
      ...page,
      reviews: page.reviews.map((review) => ({ ...review, reported: true })),
    }
    return null
  })

  const ReviewList = () => {
    const { data } = useInfiniteQuery(options)
    return (
      <RestaurantReviewSection
        restaurantId="9"
        restaurantName="테스트 식당"
        rating={3.8}
        reviewCount={1}
        ratingDistribution={{ five: 1, four: 0, three: 0, two: 0, one: 0 }}
        reviews={
          data?.pages.flatMap((entry) =>
            entry.reviews.map((review) => ({
              id: String(review.reviewId),
              reviewerName: review.reviewerNickname ?? '',
              rating: review.rating ?? 0,
              date: '2026.11.19',
              content: review.content ?? '',
              images: [],
              keywords: [],
              mine: review.mine,
              reported: review.reported,
            })),
          ) ?? []
        }
        hasMoreReviews={false}
        isReviewListLoading={false}
        loadMoreRef={createRef()}
        selectedSort="latest"
        onPressReviewImage={vi.fn()}
        onPressWriteReview={vi.fn()}
        onSelectSort={vi.fn()}
      />
    )
  }

  const { container } = render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/restaurants/9']}>
        <Routes>
          <Route path="/restaurants/:restaurantId" element={<ReviewList />} />
          <Route
            path="/reviews/:reviewId/report"
            element={<ReviewReportPage />}
          />
        </Routes>
      </MemoryRouter>
      <ToastRegion />
    </QueryClientProvider>,
  )

  container.setAttribute('data-page-scroll', '')
  return { apiRequest, container, client, options, page }
}

const chooseReviewAction = (action: '차단하기' | '신고하기') => {
  fireEvent.click(
    screen.getByRole('button', { name: '리뷰 작성자 리뷰 더보기' }),
  )
  fireEvent.click(screen.getByRole('button', { name: action }))
}

afterEach(() => {
  vi.restoreAllMocks()
  cleanup()
  toastQueue.clear()
  auth.isAuthenticated = true
})

describe('리뷰 차단·신고', () => {
  it.each([
    ['아래', 340, 'top-full'],
    ['위', 650, 'bottom-full'],
  ] as const)('더보기 메뉴를 %s에 표시한다', (_side, triggerTop, position) => {
    const { container } = renderFlow()
    const trigger = screen.getByRole('button', {
      name: '리뷰 작성자 리뷰 더보기',
    })
    const getRect = HTMLElement.prototype.getBoundingClientRect
    const rect = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockImplementation(function (this: HTMLElement) {
        if (this === container) return new DOMRect(0, 0, 393, 700)
        if (this === trigger) return new DOMRect(341, triggerTop, 32, 32)
        if (this.id && this.id === trigger.getAttribute('aria-controls'))
          return new DOMRect(231, triggerTop + 32, 142, 82)
        return getRect.call(this)
      })
    try {
      fireEvent.click(trigger)
      expect(
        screen.getByRole('button', { name: '신고하기' }).parentElement,
      ).toHaveClass(position)
    } finally {
      rect.mockRestore()
    }
  })

  it('차단 실패 시 토스트를 한 번만 표시하고 재시도할 수 있다', async () => {
    const { apiRequest } = renderFlow()
    const addToast = vi.spyOn(toastQueue, 'add')
    apiRequest.mockRejectedValueOnce(new Error('network'))
    chooseReviewAction('차단하기')
    const confirm = within(screen.getByRole('dialog')).getByRole('button', {
      name: '차단하기',
    })
    fireEvent.click(confirm)
    expect(await screen.findByText('사용자를 차단하지 못했어요.')).toBeVisible()
    expect(addToast).toHaveBeenCalledTimes(1)
    expect(screen.getByText('테스트 리뷰')).toBeInTheDocument()
    toastQueue.clear()
    fireEvent.click(confirm)
    expect(await screen.findByText('사용자를 차단했어요.')).toBeVisible()
    expect(apiRequest).toHaveBeenCalledTimes(2)
  })

  it('차단 취소 후 목록을 유지하고, 성공 후 작성자 리뷰를 숨긴다', async () => {
    const { apiRequest } = renderFlow()
    chooseReviewAction('차단하기')
    expect(screen.getByRole('dialog')).toHaveTextContent(
      /차단하면 서로의 게시글과 리뷰를 볼 수 없으며,\s*차단 후에는 해제할 수 없습니다\./,
    )
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: '돌아가기',
      }),
    )
    expect(apiRequest).not.toHaveBeenCalled()
    expect(screen.getByText('테스트 리뷰')).toBeInTheDocument()

    chooseReviewAction('차단하기')
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: '차단하기',
      }),
    )
    await screen.findByText('작성된 리뷰가 없습니다.')
    expect(apiRequest).toHaveBeenCalledExactlyOnceWith(
      '/api/v1/reviews/1/author-blocks',
      { method: 'POST' },
    )
  })

  it('본인 리뷰에는 관리 메뉴를 표시하지 않는다', () => {
    renderFlow('own')
    expect(
      screen.queryByRole('button', { name: '리뷰 작성자 리뷰 더보기' }),
    ).not.toBeInTheDocument()
  })

  it.each(['신고하기', '차단하기'] as const)(
    '비회원 %s 로그인 후 리뷰로 돌아갈 경로를 보존한다',
    async (action) => {
      auth.isAuthenticated = false
      const { apiRequest } = renderFlow()
      chooseReviewAction(action)
      expect(
        await screen.findByRole('dialog', { name: '로그인 안내' }),
      ).toBeVisible()
      fireEvent.click(
        screen.getByRole('button', { name: '카카오로 로그인하기' }),
      )
      expect(startKakaoOAuth).toHaveBeenCalledWith(
        '/restaurants/9?reviewRestaurantId=9',
      )
      expect(apiRequest).not.toHaveBeenCalled()
    },
  )

  it('신고 상세 입력창은 내용에 맞게 최대 세 줄까지 커지고 비우면 원래 높이로 돌아온다', () => {
    renderFlow()
    chooseReviewAction('신고하기')
    const details = screen.getByRole('textbox', {
      name: '상세 내용',
    }) as HTMLTextAreaElement
    // jsdom does not measure native textarea rows.
    Object.defineProperties(details, {
      offsetHeight: { get: () => 34 + details.rows * 19 },
      clientHeight: { get: () => 32 + details.rows * 19 },
      scrollHeight: { get: () => 32 + details.value.split('\n').length * 19 },
    })

    expect(details).toHaveAttribute('rows', '1')
    expect(details.style.height).toBe('')
    fireEvent.change(details, { target: { value: '첫 줄\n둘째 줄' } })
    expect(details.style.height).toBe('72px')
    fireEvent.change(details, {
      target: { value: '첫 줄\n둘째 줄\n셋째 줄\n넷째 줄' },
    })
    expect(details.style.height).toBe('91px')
    fireEvent.change(details, { target: { value: '한 줄' } })
    expect(details.style.height).toBe('53px')
    fireEvent.change(details, { target: { value: '' } })
    expect(details.style.height).toBe('')
  })

  it('신고 사유와 최대 1000자를 검증하고, 취소·실패 후 입력을 보존한다', async () => {
    const { apiRequest } = renderFlow()
    const addToast = vi.spyOn(toastQueue, 'add')
    apiRequest.mockRejectedValueOnce(new Error('network'))
    chooseReviewAction('신고하기')
    const submit = await screen.findByRole('button', { name: '신고하기' })
    expect(submit).toBeDisabled()
    expect(screen.getAllByRole('radio')).toHaveLength(7)
    expect(
      screen.getByRole('radio', {
        name: '리뷰 작성 대행 업체를 통해 게재된 허위 리뷰',
      }),
    ).not.toBeChecked()
    fireEvent.click(screen.getByRole('radio', { name: '다른 매장 리뷰' }))
    const details = screen.getByRole('textbox', { name: '상세 내용' })
    expect(details).toHaveAttribute(
      'placeholder',
      '신고 사유를 자세히 작성해 주세요.',
    )
    fireEvent.change(details, { target: { value: '가'.repeat(1001) } })
    expect(details).toHaveValue('가'.repeat(1000))
    expect(screen.getByText('최대 1000자까지 입력할 수 있어요.')).toBeVisible()
    fireEvent.click(submit)
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: '돌아가기',
      }),
    )
    expect(apiRequest).not.toHaveBeenCalled()
    expect(details).toHaveValue('가'.repeat(1000))

    fireEvent.click(submit)
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: '신고하기',
      }),
    )
    expect(await screen.findByText('신고를 접수하지 못했어요.')).toBeVisible()
    expect(addToast).toHaveBeenCalledTimes(1)
    toastQueue.clear()
    expect(details).toHaveValue('가'.repeat(1000))
    expect(screen.getByRole('radio', { name: '다른 매장 리뷰' })).toBeChecked()
    fireEvent.click(submit)
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: '신고하기',
      }),
    )
    expect(await screen.findByText('테스트 리뷰')).toBeInTheDocument()
    expect(await screen.findByText('신고가 접수되었어요.')).toBeVisible()
    toastQueue.clear()
    chooseReviewAction('신고하기')
    expect(await screen.findByText('이미 신고한 리뷰예요.')).toBeVisible()
    expect(
      screen.queryByRole('group', { name: /신고 사유/ }),
    ).not.toBeInTheDocument()
    expect(apiRequest).toHaveBeenCalledTimes(2)
    expect(apiRequest).toHaveBeenLastCalledWith('/api/v1/reviews/1/reports', {
      method: 'POST',
      json: { reason: 'OTHER_STORE_REVIEW', detail: '가'.repeat(1000) },
    })
  })

  it('서버가 중복 신고를 반환하면 입력 없이 목록으로 돌아가 안내한다', async () => {
    const { apiRequest } = renderFlow()
    apiRequest.mockRejectedValueOnce(
      new ApiError(
        {
          success: false,
          data: null,
          path: '/api/v1/reviews/1/reports',
          timestamp: '2026-12-13T00:00:00Z',
          code: 'REVIEW-011',
          message: '이미 신고한 리뷰입니다.',
        },
        409,
      ),
    )

    chooseReviewAction('신고하기')
    fireEvent.click(
      screen.getByRole('radio', { name: '근거 없이 악의적인 내용' }),
    )
    fireEvent.click(screen.getByRole('button', { name: '신고하기' }))
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: '신고하기',
      }),
    )

    expect(await screen.findByText('이미 신고한 리뷰예요.')).toBeVisible()
    expect(await screen.findByText('테스트 리뷰')).toBeInTheDocument()
    expect(apiRequest).toHaveBeenCalledExactlyOnceWith(
      '/api/v1/reviews/1/reports',
      {
        method: 'POST',
        json: { reason: 'GROUNDLESS_MALICIOUS', detail: undefined },
      },
    )
  })
})
