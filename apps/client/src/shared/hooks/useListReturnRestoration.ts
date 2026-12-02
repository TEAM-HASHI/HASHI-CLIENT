import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'
import { getAuthSessionVersion } from '@/shared/auth/authSession'
import { getPageScrollY, scrollPageTo } from '@/shared/utils/pageScroll'

type ScrollPosition = {
  scrollTop: number
  scrollLeft?: number
}

export type ListReturnQuerySeed<T> = {
  initialData?: T
  initialDataUpdatedAt?: number
}

const MAX_SCROLL_ENTRIES = 16

export const getSessionListReturnKey = (key: string) =>
  `${getAuthSessionVersion()}:${key}`

export const createListReturnStore = <T = never>() => {
  const positions = new Map<string, ScrollPosition>()
  let pending: { key: string; seed: ListReturnQuerySeed<T> } | undefined

  return {
    querySeed: (key: string) =>
      pending?.key === key ? pending.seed : undefined,
    position: (key: string) => positions.get(key),
    save: (
      key: string,
      position: ScrollPosition,
      seed?: ListReturnQuerySeed<T>,
    ) => {
      positions.delete(key)
      positions.set(key, position)
      if (positions.size > MAX_SCROLL_ENTRIES) {
        const oldest = positions.keys().next().value
        if (oldest !== undefined) positions.delete(oldest)
      }
      if (seed) pending = { key, seed }
    },
    releaseSeed: (key: string) => {
      if (pending?.key === key) pending = undefined
    },
  }
}

type UseListReturnRestorationParams<T> = {
  locationKey: string
  ready: boolean
  store: ReturnType<typeof createListReturnStore<T>>
  target?: 'page'
  horizontalRef?: RefObject<HTMLElement | null>
}

export const useListReturnRestoration = <T>({
  locationKey,
  ready,
  store,
  target,
  horizontalRef,
}: UseListReturnRestorationParams<T>) => {
  const scrollRef = useRef<HTMLDivElement>(null)
  const restored = useRef(false)

  useLayoutEffect(() => {
    restored.current = false
  }, [locationKey])

  useLayoutEffect(() => {
    if (!ready || restored.current || target === 'page' || !scrollRef.current)
      return
    const position = store.position(locationKey)
    if (position) {
      restored.current = true
      scrollRef.current.scrollTop = position.scrollTop
      store.releaseSeed(locationKey)
    }
  }, [locationKey, ready, store, target])

  useEffect(() => {
    if (
      target !== 'page' ||
      !ready ||
      restored.current ||
      !store.position(locationKey)
    )
      return
    // The shared layout resets its scroller on route changes.
    const frame = requestAnimationFrame(() => {
      const position = store.position(locationKey)
      if (!position) return
      restored.current = true
      scrollPageTo({ top: position.scrollTop, behavior: 'instant' })
      if (horizontalRef?.current && position.scrollLeft !== undefined)
        horizontalRef.current.scrollLeft = position.scrollLeft
      store.releaseSeed(locationKey)
    })
    return () => cancelAnimationFrame(frame)
  }, [horizontalRef, locationKey, ready, store, target])

  const capture = (data?: T, dataUpdatedAt = 0) => {
    store.save(
      locationKey,
      {
        scrollTop:
          target === 'page'
            ? getPageScrollY()
            : (scrollRef.current?.scrollTop ?? 0),
        scrollLeft: horizontalRef?.current?.scrollLeft,
      },
      data === undefined
        ? undefined
        : {
            initialData: data,
            initialDataUpdatedAt: dataUpdatedAt,
          },
    )
  }

  const reset = () => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0
    }
  }

  return { scrollRef, capture, reset }
}
