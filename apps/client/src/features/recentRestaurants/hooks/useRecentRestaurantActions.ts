import { useEffect, useRef } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { deleteAccountRecentRestaurants } from '@/features/recentRestaurants/api/recentRestaurantsApi'
import {
  assertRecentRestaurantSession,
  mergeDeviceRecentRestaurants,
} from '@/features/recentRestaurants/recentRestaurantsSync'
import {
  recentRestaurantQueryKeys,
  useRecentRestaurantSessionVersion,
} from '@/features/recentRestaurants/queries/recentRestaurantQueries'
import { getAuthSessionVersion } from '@/shared/auth/authSession'
import { useAuthStatus } from '@/shared/hooks/useAuthStatus'
import { captureError } from '@/shared/lib/sentry'

export const useRecentRestaurantSessionSync = () => {
  const session = useRecentRestaurantSessionVersion()
  const { isAuthenticated } = useAuthStatus()
  const client = useQueryClient()
  useEffect(() => {
    if (!isAuthenticated) return
    void mergeDeviceRecentRestaurants(session)
      .then((merged) => {
        if (merged && session === getAuthSessionVersion())
          return client.invalidateQueries({
            queryKey: recentRestaurantQueryKeys.list(session),
          })
      })
      .catch((error: unknown) => {
        if (session === getAuthSessionVersion()) captureError(error)
      })
  }, [client, isAuthenticated, session])
}

export const useDeleteRecentRestaurant = () => {
  const client = useQueryClient()
  const session = useRecentRestaurantSessionVersion()
  const pending = useRef<number | undefined>(undefined)
  const mutation = useMutation({
    mutationFn: async (restaurantId: number | undefined) => {
      assertRecentRestaurantSession(session)
      await mergeDeviceRecentRestaurants(session)
      assertRecentRestaurantSession(session)
      await deleteAccountRecentRestaurants(restaurantId)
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
