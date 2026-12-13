import '@testing-library/jest-dom/vitest'

import { QueryClientProvider } from '@tanstack/react-query'
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ReviewNewPage } from '@/pages/reviewNew'
import { createReview } from '@/pages/reviewNew/api/createReview'
import { getReviewContext } from '@/pages/reviewNew/api/getReviewContext'
import { uploadMediaAsset } from '@/shared/api/uploadMediaAsset'
import { createQueryClient } from '@/shared/lib/queryClient'

const { navigateMock, routeState } = vi.hoisted(() => ({
  navigateMock: vi.fn(),
  routeState: { reservationId: '23' },
}))

const createObjectURLMock = vi.fn((file: File) => `blob:${file.name}`)
const revokeObjectURLMock = vi.fn()
const reviewContextResponse = {
  reservationId: 23,
  restaurantId: 1,
  restaurantName: '하시 식당',
  restaurantThumbnailUrl: 'https://cdn.hashi.kr/restaurants/hashi.jpg',
  visitedAt: '2026-06-28T19:00:00',
  adultCount: 2,
  teenCount: 1,
  childCount: 0,
  reviewable: true,
  reviewKeywordOptions: [
    { code: 'FOOD_IS_DELICIOUS', label: '음식이 맛있어요' },
    { code: 'STAFF_IS_KIND', label: '직원분이 친절해요' },
  ],
}

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>()

  return {
    ...actual,
    useNavigate: () => navigateMock,
    useSearchParams: () => [
      new URLSearchParams({ reservationId: routeState.reservationId }),
    ],
  }
})

vi.mock('@/pages/reviewNew/api/createReview', () => ({
  createReview: vi.fn(),
}))

vi.mock('@/pages/reviewNew/api/getReviewContext', () => ({
  getReviewContext: vi.fn(),
}))

vi.mock('@/shared/api/uploadMediaAsset', () => ({
  uploadMediaAsset: vi.fn(),
}))

const createReviewMock = vi.mocked(createReview)
const getReviewContextMock = vi.mocked(getReviewContext)
const uploadMediaAssetMock = vi.mocked(uploadMediaAsset)

beforeEach(() => {
  routeState.reservationId = '23'
  Object.defineProperty(URL, 'createObjectURL', {
    configurable: true,
    value: createObjectURLMock,
  })
  Object.defineProperty(URL, 'revokeObjectURL', {
    configurable: true,
    value: revokeObjectURLMock,
  })
  getReviewContextMock.mockResolvedValue(reviewContextResponse)
  uploadMediaAssetMock.mockReset()
  createReviewMock.mockResolvedValue({ reviewId: 501, earnedPoint: 100 })
})

const renderReviewNewPage = () => {
  const queryClient = createQueryClient()

  return render(
    <QueryClientProvider client={queryClient}>
      <ReviewNewPage />
    </QueryClientProvider>,
  )
}

const findReviewContext = async () => {
  await screen.findByText('하시 식당')
}

const fillRequiredReviewFields = () => {
  fireEvent.click(screen.getByRole('radio', { name: '4점' }))
  fireEvent.click(screen.getByRole('button', { name: '직원분이 친절해요' }))
  fireEvent.change(screen.getByLabelText('리뷰 내용'), {
    target: { value: '정말 맛있었어요 최고예요' },
  })
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('ReviewNewPage', () => {
  it('loads and renders the review context from the reservation id', async () => {
    renderReviewNewPage()

    expect(
      screen.getByText('리뷰 작성 정보를 불러오는 중입니다.'),
    ).toBeInTheDocument()
    expect(await screen.findByText('하시 식당')).toBeInTheDocument()
    expect(screen.getByText('2026. 6. 28 19:00 방문')).toBeInTheDocument()
    expect(screen.getByText('어른 2명 · 청소년 1명')).toBeInTheDocument()
    const deliciousKeyword = screen.getByRole('button', {
      name: '음식이 맛있어요',
    })
    const kindKeyword = screen.getByRole('button', {
      name: '직원분이 친절해요',
    })

    expect(deliciousKeyword).toBeInTheDocument()
    expect(deliciousKeyword.querySelector('svg')).not.toBeNull()
    expect(kindKeyword).toBeInTheDocument()
    expect(kindKeyword.querySelector('svg')).not.toBeNull()
    expect(getReviewContextMock).toHaveBeenCalledWith(23)
  })

  it('does not request context for a non-decimal reservation id', () => {
    routeState.reservationId = '1e2'

    renderReviewNewPage()

    expect(
      screen.getByText('리뷰 작성 예약 정보를 확인할 수 없습니다.'),
    ).toBeInTheDocument()
    expect(getReviewContextMock).not.toHaveBeenCalled()
  })

  it('renders the solo dining icon and submits its API code unchanged', async () => {
    getReviewContextMock.mockResolvedValue({
      ...reviewContextResponse,
      reviewKeywordOptions: [
        { code: 'GOOD_FOR_SOLO_DINING', label: '혼밥하기 좋아요' },
      ],
    })
    renderReviewNewPage()
    await findReviewContext()
    const keyword = screen.getByRole('button', { name: '혼밥하기 좋아요' })

    expect(keyword.querySelector('svg')).not.toBeNull()
    fireEvent.click(keyword)
    fireEvent.click(screen.getByRole('radio', { name: '4점' }))
    fireEvent.change(screen.getByLabelText('리뷰 내용'), {
      target: { value: '혼자 방문해도 편하게 식사했습니다.' },
    })
    fireEvent.click(screen.getByRole('button', { name: '저장하기' }))

    await waitFor(() =>
      expect(createReviewMock).toHaveBeenCalledWith({
        reservationId: 23,
        rating: 4,
        keywordCodes: ['GOOD_FOR_SOLO_DINING'],
        content: '혼자 방문해도 편하게 식사했습니다.',
        imageAssetIds: [],
      }),
    )
  })

  it('shows an error state when context loading fails', async () => {
    getReviewContextMock.mockRejectedValue(new Error('context failed'))

    renderReviewNewPage()

    expect(
      await screen.findByText('리뷰 작성 정보를 불러오지 못했습니다.'),
    ).toBeInTheDocument()
  })

  it('returns to the entry route from the header', async () => {
    renderReviewNewPage()
    await findReviewContext()

    fireEvent.click(screen.getByRole('button', { name: '뒤로가기' }))

    expect(navigateMock).toHaveBeenCalledWith(-1)
  })

  it('keeps save disabled before the required review fields are valid', async () => {
    renderReviewNewPage()
    await findReviewContext()

    expect(screen.getByRole('button', { name: '저장하기' })).toBeDisabled()
  })

  it('limits a 1,001-character attempt to 1,000 characters and keeps save enabled', async () => {
    renderReviewNewPage()
    await findReviewContext()
    fireEvent.click(screen.getByRole('radio', { name: '4점' }))
    fireEvent.click(screen.getByRole('button', { name: '직원분이 친절해요' }))
    const overLimitReviewText = '가'.repeat(1001)

    fireEvent.change(screen.getByLabelText('리뷰 내용'), {
      target: { value: overLimitReviewText },
    })

    expect(screen.getByLabelText('리뷰 내용')).toHaveValue('가'.repeat(1000))
    expect(
      screen.queryByText('글자 수 제한을 초과했어요.'),
    ).not.toBeInTheDocument()
    expect(screen.getByText('1000')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '저장하기' })).toBeEnabled()
  })

  it('submits review fields and navigates to the created detail', async () => {
    renderReviewNewPage()
    await findReviewContext()
    fillRequiredReviewFields()

    fireEvent.click(screen.getByRole('button', { name: '저장하기' }))

    await waitFor(() => {
      expect(uploadMediaAssetMock).not.toHaveBeenCalled()
      expect(createReviewMock).toHaveBeenCalledWith({
        reservationId: 23,
        rating: 4,
        keywordCodes: ['STAFF_IS_KIND'],
        content: '정말 맛있었어요 최고예요',
        imageAssetIds: [],
      })
    })
    expect(navigateMock).toHaveBeenCalledWith('/reviews/501')
  })

  it('retries only the failed file and submits ready IDs in selection order', async () => {
    renderReviewNewPage()
    await findReviewContext()
    fillRequiredReviewFields()
    const files = [
      new File(['first'], 'first.jpg', { type: 'image/jpeg' }),
      new File(['second'], 'second.png', { type: 'image/png' }),
    ]
    uploadMediaAssetMock
      .mockResolvedValueOnce('asset-a')
      .mockRejectedValueOnce(new Error('processing failed'))
      .mockResolvedValueOnce('asset-b')
    fireEvent.change(screen.getByLabelText('리뷰 사진 첨부'), {
      target: { files },
    })

    fireEvent.click(screen.getByRole('button', { name: '저장하기' }))

    expect(
      await screen.findByRole('alert', { name: '리뷰 저장 실패' }),
    ).toBeInTheDocument()
    expect(createReviewMock).not.toHaveBeenCalled()
    expect(
      screen.getByRole('img', { name: 'first.jpg 미리보기' }),
    ).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: '저장하기' }))

    await waitFor(() => {
      expect(
        uploadMediaAssetMock.mock.calls.map(([file, purpose]) => [
          file.name,
          purpose,
        ]),
      ).toEqual([
        ['first.jpg', 'REVIEW'],
        ['second.png', 'REVIEW'],
        ['second.png', 'REVIEW'],
      ])
      expect(createReviewMock).toHaveBeenCalledWith({
        reservationId: 23,
        rating: 4,
        keywordCodes: ['STAFF_IS_KIND'],
        content: '정말 맛있었어요 최고예요',
        imageAssetIds: ['asset-a', 'asset-b'],
      })
    })
  })

  it('locks the draft while processing and cancels unfinished photos on exit', async () => {
    let finish!: (assetId: string) => void
    uploadMediaAssetMock.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve
        }),
    )
    const { unmount } = renderReviewNewPage()
    await findReviewContext()
    fillRequiredReviewFields()
    const file = new File(['image'], 'pending.jpg', { type: 'image/jpeg' })
    fireEvent.change(screen.getByLabelText('리뷰 사진 첨부'), {
      target: { files: [file] },
    })
    fireEvent.click(screen.getByRole('button', { name: '저장하기' }))

    await waitFor(() =>
      expect(screen.getByLabelText('리뷰 사진 첨부')).toBeDisabled(),
    )
    expect(
      screen.getByRole('button', { name: 'pending.jpg 사진 삭제' }),
    ).toBeDisabled()
    expect(createReviewMock).not.toHaveBeenCalled()
    const signal = uploadMediaAssetMock.mock.calls[0][2]
    unmount()
    expect(signal.aborted).toBe(true)
    await act(async () => {
      finish('late-ready')
    })
    expect(createReviewMock).not.toHaveBeenCalled()
  })

  it('shows a retryable message and stays on the page when creation fails', async () => {
    createReviewMock.mockRejectedValue(new Error('create failed'))
    renderReviewNewPage()
    await findReviewContext()
    fillRequiredReviewFields()

    fireEvent.click(screen.getByRole('button', { name: '저장하기' }))

    expect(
      await screen.findByRole('alert', {
        name: '리뷰 저장 실패',
      }),
    ).toHaveTextContent('리뷰를 저장하지 못했습니다. 다시 시도해주세요.')
    expect(navigateMock).not.toHaveBeenCalledWith('/reviews/501')
    expect(screen.getByRole('button', { name: '저장하기' })).toBeEnabled()
  })

  it('keeps save disabled when the context says the reservation is not reviewable', async () => {
    getReviewContextMock.mockResolvedValue({
      ...reviewContextResponse,
      reviewable: false,
      reviewUnavailableReason: 'ALREADY_REVIEWED',
    })
    renderReviewNewPage()
    await findReviewContext()
    fillRequiredReviewFields()

    expect(screen.getByRole('button', { name: '저장하기' })).toBeDisabled()
  })

  it('keeps the existing photo count and size validation', async () => {
    renderReviewNewPage()
    await findReviewContext()
    const largePhotoFile = new File(['large-image'], 'large-review.png', {
      type: 'image/png',
    })
    Object.defineProperty(largePhotoFile, 'size', { value: 6 * 1024 * 1024 })

    fireEvent.change(screen.getByLabelText('리뷰 사진 첨부'), {
      target: { files: [largePhotoFile] },
    })

    expect(screen.getByText('용량이 초과되었어요.')).toBeInTheDocument()
  })
})
