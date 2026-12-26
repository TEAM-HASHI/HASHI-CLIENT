import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook } from '@testing-library/react'
import type { PropsWithChildren } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { pointQueryKeys } from '@/features/point/queries/pointQueryKeys'
import { deleteReview } from '@/features/review/api/deleteReview'
import { useDeleteReviewMutation } from '@/features/review/mutations/useDeleteReviewMutation'
import { myReviewQueryKeys } from '@/features/review/queries/myReviewQueryKeys'
import { visitedReservationQueryKeys } from '@/features/review/queries/visitedReservationQueryKeys'

vi.mock('@/features/review/api/deleteReview', () => ({
  deleteReview: vi.fn(),
}))

describe('useDeleteReviewMutation', () => {
  it.each([true, false])(
    'refreshes cached balance only after successful deletion (success: %s)',
    async (succeeds) => {
      const error = new Error('Deletion failed')
      if (succeeds) vi.mocked(deleteReview).mockResolvedValue(null)
      else vi.mocked(deleteReview).mockRejectedValue(error)
      const queryClient = new QueryClient()
      const invalidateQueries = vi.spyOn(queryClient, 'invalidateQueries')
      queryClient.setQueryData(pointQueryKeys.myBalance(), {
        availablePoint: 500,
      })
      queryClient.setQueryData(myReviewQueryKeys.detail(31), { reviewId: 31 })
      const wrapper = ({ children }: PropsWithChildren) => (
        <QueryClientProvider client={queryClient}>
          {children}
        </QueryClientProvider>
      )
      const { result } = renderHook(() => useDeleteReviewMutation(), {
        wrapper,
      })

      if (!succeeds) {
        await act(async () => {
          await expect(result.current.mutateAsync(31)).rejects.toBe(error)
        })
        expect(invalidateQueries).not.toHaveBeenCalled()
        expect(
          queryClient.getQueryState(pointQueryKeys.myBalance())?.isInvalidated,
        ).toBe(false)
        expect(queryClient.getQueryData(myReviewQueryKeys.detail(31))).toEqual({
          reviewId: 31,
        })
        return
      }

      await act(() => result.current.mutateAsync(31))

      expect(deleteReview).toHaveBeenCalledWith(31, expect.anything())
      expect(invalidateQueries).toHaveBeenCalledWith({
        queryKey: myReviewQueryKeys.lists(),
      })
      expect(invalidateQueries).toHaveBeenCalledWith({
        queryKey: visitedReservationQueryKeys.all,
      })
      expect(invalidateQueries).toHaveBeenCalledWith({
        queryKey: myReviewQueryKeys.count(),
      })
      expect(invalidateQueries).toHaveBeenCalledWith({
        queryKey: pointQueryKeys.myBalance(),
      })
      expect(
        queryClient.getQueryState(pointQueryKeys.myBalance())?.isInvalidated,
      ).toBe(true)
      expect(queryClient.getQueryData(pointQueryKeys.myBalance())).toEqual({
        availablePoint: 500,
      })
      expect(invalidateQueries).toHaveBeenCalledTimes(4)
      expect(
        queryClient.getQueryData(myReviewQueryKeys.detail(31)),
      ).toBeUndefined()
    },
  )
})
