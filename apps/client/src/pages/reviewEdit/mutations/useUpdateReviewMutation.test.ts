import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook } from '@testing-library/react'
import { createElement, type PropsWithChildren } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ApiError } from '@/shared/api/apiError'
import { uploadMediaAsset } from '@/shared/api/uploadMediaAsset'
import { restaurantDetailQueryKeys } from '@/features/restaurantDetail/queries/restaurantDetailQueryKeys'
import { restaurantPhotoQueryKeys } from '@/features/restaurantDetail/queries/restaurantPhotoQueryOptions'
import { myReviewQueryKeys } from '@/features/review/queries/myReviewQueryKeys'
import { updateReview } from '@/pages/reviewEdit/api/updateReview'
import { useUpdateReviewMutation } from '@/pages/reviewEdit/mutations/useUpdateReviewMutation'

vi.mock('@/pages/reviewEdit/api/updateReview', () => ({
  updateReview: vi.fn(),
}))

vi.mock('@/shared/api/uploadMediaAsset', () => ({ uploadMediaAsset: vi.fn() }))

beforeEach(() => {
  vi.mocked(uploadMediaAsset).mockReset()
  vi.mocked(updateReview).mockReset()
})

const variables = {
  reviewId: 5,
  restaurantId: 9,
  rating: 4,
  keywordCodes: ['FOOD_IS_DELICIOUS'],
  content: '리뷰를 수정한 내용입니다.',
  existingReviewImageIds: [14],
  photoFiles: [new File(['image'], 'new.jpg', { type: 'image/jpeg' })],
}

const renderMutation = () => {
  const client = new QueryClient()
  const wrapper = ({ children }: PropsWithChildren) =>
    createElement(QueryClientProvider, { client }, children)
  return renderHook(() => useUpdateReviewMutation(5), { wrapper })
}

describe('useUpdateReviewMutation', () => {
  it('does not patch when image upload fails', async () => {
    vi.mocked(uploadMediaAsset).mockRejectedValue(new Error('upload failed'))
    const { result, unmount } = renderMutation()
    await act(async () => {
      await expect(result.current.mutateAsync(variables)).rejects.toThrow(
        'upload failed',
      )
    })
    expect(updateReview).not.toHaveBeenCalled()
    unmount()
  })

  it('replaces a rejected asset on retry without re-uploading saved images', async () => {
    vi.mocked(uploadMediaAsset)
      .mockResolvedValueOnce('old')
      .mockResolvedValueOnce('new')
    vi.mocked(updateReview)
      .mockRejectedValueOnce(
        new ApiError(
          {
            success: false,
            code: 'MEDIA-007',
            message: 'already bound',
            data: null,
            timestamp: '2026-07-14T00:00:00.000Z',
            path: '/api/v1/reviews/5',
          },
          409,
        ),
      )
      .mockResolvedValueOnce(undefined)
    const { result, unmount } = renderMutation()
    await act(async () => {
      await expect(result.current.mutateAsync(variables)).rejects.toThrow(
        'already bound',
      )
      await result.current.mutateAsync(variables)
    })
    expect(uploadMediaAsset).toHaveBeenCalledTimes(2)
    expect(updateReview).toHaveBeenLastCalledWith(5, {
      rating: 4,
      keywordCodes: ['FOOD_IS_DELICIOUS'],
      content: '리뷰를 수정한 내용입니다.',
      images: [{ reviewImageId: 14 }, { imageAssetId: 'new' }],
    })
    unmount()
  })

  it('refreshes cached edit context and inactive detail before saving completes', async () => {
    vi.mocked(updateReview).mockResolvedValue(undefined)
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: 30_000 } },
    })
    const oldContext = { reviewId: 5, content: '이전 리뷰', images: [] }
    const newContext = { reviewId: 5, content: '수정한 리뷰', images: [] }
    const oldDetail = { reviewId: 5, content: '이전 리뷰' }
    const newDetail = { reviewId: 5, content: '수정한 리뷰' }
    let serverContext = oldContext
    let serverDetail = oldDetail
    const getContext = vi.fn(async () => serverContext)
    const getDetail = vi.fn(async () => serverDetail)

    await queryClient.prefetchQuery({
      queryKey: myReviewQueryKeys.editContext(5),
      queryFn: getContext,
    })
    await queryClient.prefetchQuery({
      queryKey: myReviewQueryKeys.detail(5),
      queryFn: getDetail,
    })
    serverContext = newContext
    serverDetail = newDetail

    const wrapper = ({ children }: PropsWithChildren) =>
      createElement(QueryClientProvider, { client: queryClient }, children)
    const { result } = renderHook(() => useUpdateReviewMutation(), { wrapper })

    await act(() =>
      result.current.mutateAsync({ ...variables, photoFiles: [] }),
    )

    expect(queryClient.getQueryData(myReviewQueryKeys.editContext(5))).toEqual(
      newContext,
    )
    expect(queryClient.getQueryData(myReviewQueryKeys.detail(5))).toEqual(
      newDetail,
    )
    expect(getContext).toHaveBeenCalledTimes(2)
    expect(getDetail).toHaveBeenCalledTimes(2)
  })

  it('invalidates affected review and restaurant caches after saving', async () => {
    vi.mocked(updateReview).mockResolvedValue(undefined)
    const queryClient = new QueryClient()
    const invalidateQueries = vi.spyOn(queryClient, 'invalidateQueries')
    const wrapper = ({ children }: PropsWithChildren) =>
      createElement(QueryClientProvider, { client: queryClient }, children)
    const { result } = renderHook(() => useUpdateReviewMutation(), { wrapper })

    await act(() =>
      result.current.mutateAsync({ ...variables, photoFiles: [] }),
    )

    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: myReviewQueryKeys.detail(5),
      refetchType: 'all',
    })
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: myReviewQueryKeys.editContext(5),
      refetchType: 'all',
    })
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: myReviewQueryKeys.lists(),
    })
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: restaurantDetailQueryKeys.detail(9),
    })
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: restaurantPhotoQueryKeys.restaurant(9),
    })
    expect(invalidateQueries).toHaveBeenCalledTimes(5)
  })
})
