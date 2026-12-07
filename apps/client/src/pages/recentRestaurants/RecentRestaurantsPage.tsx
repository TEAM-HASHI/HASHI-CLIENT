import { useLayoutEffect, useState } from 'react'
import { useLocation, useNavigate, useNavigationType } from 'react-router-dom'

import { ROUTES } from '@/app/router/path'
import { getRestaurantDetailPath } from '@/app/router/routePaths'
import {
  RecentRestaurantsScreen,
  type RecentRestaurantsState,
  type RecentRestaurantActions,
} from '@/pages/recentRestaurants/components/RecentRestaurantsScreen'
import {
  createListReturnStore,
  getSessionListReturnKey,
} from '@/shared/hooks/useListReturnRestoration'
import { getPageScrollY, scrollPageTo } from '@/shared/utils/pageScroll'

type RecentRestaurantsContentProps =
  | { state: { status: 'unavailable' } }
  | ({ state: RecentRestaurantsState; dataUpdatedAt: number } & Omit<
      RecentRestaurantActions,
      'onRestaurantClick'
    >)

type LoadedRestaurants = Extract<RecentRestaurantsState, { status: 'success' }>
const returnStore = createListReturnStore<LoadedRestaurants>()

export const RecentRestaurantsContent = (
  props: RecentRestaurantsContentProps,
) => {
  const navigate = useNavigate()
  const { key } = useLocation()
  const navigationType = useNavigationType()
  const entryKey = getSessionListReturnKey(key)
  const [entry, setEntry] = useState(() => ({
    key: entryKey,
    seed:
      navigationType === 'POP' ? returnStore.querySeed(entryKey) : undefined,
  }))
  if (entry.key !== entryKey) {
    setEntry({
      key: entryKey,
      seed:
        navigationType === 'POP' ? returnStore.querySeed(entryKey) : undefined,
    })
  }
  const hasNewData =
    'dataUpdatedAt' in props &&
    props.state.status === 'success' &&
    props.dataUpdatedAt > (entry.seed?.initialDataUpdatedAt ?? 0)
  if (entry.seed && hasNewData) {
    setEntry({ key: entryKey, seed: undefined })
  }
  const state =
    !hasNewData &&
    (props.state.status === 'loading' || props.state.status === 'success')
      ? (entry.seed?.initialData ?? props.state)
      : props.state

  useLayoutEffect(() => {
    if (state.status !== 'success') return
    const position =
      navigationType === 'POP' ? returnStore.position(entryKey) : undefined
    const frame = requestAnimationFrame(() => {
      scrollPageTo({ top: position?.scrollTop ?? 0, behavior: 'instant' })
    })
    return () => cancelAnimationFrame(frame)
  }, [entryKey, navigationType, state.status])

  const onBack = () => navigate(ROUTES.mypage, { replace: true })
  if (state.status === 'unavailable' || !('onSave' in props)) {
    return (
      <RecentRestaurantsScreen
        state={{ status: 'unavailable' }}
        onBack={onBack}
      />
    )
  }
  return (
    <RecentRestaurantsScreen
      {...props}
      state={state}
      onBack={onBack}
      onRestaurantClick={(restaurantId) => {
        if (state.status === 'success') {
          returnStore.save(
            entryKey,
            { scrollTop: getPageScrollY() },
            {
              initialData: state,
              initialDataUpdatedAt:
                state === entry.seed?.initialData
                  ? entry.seed.initialDataUpdatedAt
                  : props.dataUpdatedAt,
            },
          )
        }
        navigate(getRestaurantDetailPath(String(restaurantId)))
      }}
    />
  )
}

export const RecentRestaurantsPage = () => (
  <RecentRestaurantsContent state={{ status: 'unavailable' }} />
)
