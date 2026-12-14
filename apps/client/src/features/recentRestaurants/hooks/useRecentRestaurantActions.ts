import { useRef } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  assertRecentRestaurantSession,
  deleteRecentRestaurantHistory,
} from '@/features/recentRestaurants/recentRestaurantsSync'
import {
  recentRestaurantQueryKeys,
  useRecentRestaurantSessionVersion,
} from '@/features/recentRestaurants/queries/recentRestaurantQueries'
import { getAuthSessionVersion } from '@/shared/auth/authSession'

export const useDeleteRecentRestaurant = () => {
  const client = useQueryClient()
  const session = useRecentRestaurantSessionVersion()
  const pending = useRef<number | undefined>(undefined)
  const mutation = useMutation({
    mutationFn: async (restaurantId: number | undefined) => {
      assertRecentRestaurantSession(session)
      await deleteRecentRestaurantHistory(session, restaurantId)
      assertRecentRestaurantSession(session)
    },
    onSuccess: async () => {
      assertRecentRestaurantSession(session)
      await client.invalidateQueries({
        queryKey: recentRestaurantQueryKeys.list(session),
      })
    },
    onError: (error, variables, result, context) => {
      if (session === getAuthSessionVersion())
        client
          .getDefaultOptions()
          .mutations?.onError?.(error, variables, result, context)
    },
  })
  return {
    ...mutation,
    remove: (id?: number) => {
      if (pending.current === session) return
      pending.current = session
      void mutation
        .mutateAsync(id)
        .catch(() => undefined)
        .finally(() => {
          if (pending.current === session) pending.current = undefined
        })
    },
  }
}
