import type { FetchNextPageOptions } from '@tanstack/react-query'
import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'
import { getAuthSessionVersion } from '@/shared/auth/authSession'
import { getPageScrollTarget, getPageScrollY } from '@/shared/utils/pageScroll'

type ScrollPosition = {
  scrollTop: number
  scrollLeft?: number
}

const applyScrollPosition = (
  scroller: HTMLElement | Window,
  horizontal: HTMLElement | null | undefined,
  position: ScrollPosition | undefined,
  target: 'page' | undefined,
) => {
  if (target === 'page' && position) {
    scroller.scrollTo({ top: position.scrollTop, behavior: 'instant' })
  } else if (target !== 'page' && scroller instanceof HTMLElement) {
    scroller.scrollTop = position?.scrollTop ?? 0
  }
  if (horizontal && position?.scrollLeft !== undefined)
    horizontal.scrollLeft = position.scrollLeft
}

export type ListReturnQuerySeed<T> = {
  initialData?: T
  initialDataUpdatedAt?: number
}

const MAX_SCROLL_ENTRIES = 16

export const getSessionListReturnKey = (key: string) =>
  `${getAuthSessionVersion()}:${key}`

export const createListReturnStore = <T = never>() => {
  const entries = new Map<
    string,
    { position: ScrollPosition; seed?: ListReturnQuerySeed<T> }
  >()

  return {
    querySeed: (key: string) => entries.get(key)?.seed,
    position: (key: string) => entries.get(key)?.position,
    save: (
      key: string,
      position: ScrollPosition,
      seed?: ListReturnQuerySeed<T>,
    ) => {
      entries.delete(key)
      entries.set(key, { position, seed })
      if (entries.size > MAX_SCROLL_ENTRIES) {
        const oldest = entries.keys().next().value
        if (oldest !== undefined) entries.delete(oldest)
      }
    },
  }
}

type ListQuery<T> = {
  data?: T
  dataUpdatedAt: number
  fetchNextPage: (options?: FetchNextPageOptions) => Promise<unknown>
  hasNextPage: boolean
  isError: boolean
  isFetching: boolean
}

type UseListReturnRestorationParams<T> = {
  locationKey: string
  ready: boolean
  store: ReturnType<typeof createListReturnStore<T>>
  target?: 'page'
  horizontalRef?: RefObject<HTMLElement | null>
  query?: ListQuery<T>
}

export const useListReturnRestoration = <
  T extends { pages: readonly unknown[] },
>({
  locationKey,
  ready,
  store,
  target,
  horizontalRef,
  query,
}: UseListReturnRestorationParams<T>) => {
  const scrollRef = useRef<HTMLDivElement>(null)
  const seed = useRef<ListReturnQuerySeed<T>>(undefined)
  const capturePosition = useRef<() => void>(undefined)
  const {
    data,
    dataUpdatedAt,
    fetchNextPage,
    hasNextPage,
    isError,
    isFetching,
  } = query ?? {}
  const pageCount = data?.pages.length ?? 0
  const savedPageCount =
    store.querySeed(locationKey)?.initialData?.pages.length ?? 0
  const isRestoringPages = Boolean(
    ready &&
    (isFetching || hasNextPage) &&
    !isError &&
    pageCount < savedPageCount,
  )

  useLayoutEffect(() => {
    seed.current =
      data === undefined
        ? undefined
        : { initialData: data, initialDataUpdatedAt: dataUpdatedAt }
  }, [data, dataUpdatedAt])

  useEffect(() => {
    if (isRestoringPages && hasNextPage && !isFetching)
      void fetchNextPage?.({ cancelRefetch: false })
  }, [fetchNextPage, hasNextPage, isFetching, isRestoringPages, pageCount])

  useLayoutEffect(() => {
    if (
      target !== 'page' &&
      scrollRef.current &&
      !ready &&
      !store.position(locationKey)
    )
      scrollRef.current.scrollTop = 0
  }, [locationKey, ready, store, target])

  useLayoutEffect(() => {
    if (!ready || isRestoringPages) return
    const scroller =
      target === 'page' ? getPageScrollTarget() : scrollRef.current
    if (!scroller) return
    const horizontal = horizontalRef?.current
    const previous = store.position(locationKey)
    let position: ScrollPosition | undefined
    const record = () => {
      position = {
        scrollTop: Math.max(0, getPageScrollY(scroller)),
        scrollLeft: horizontal?.scrollLeft,
      }
    }
    const start = () => {
      applyScrollPosition(scroller, horizontal, previous, target)
      record()
      capturePosition.current = record
      scroller.addEventListener('scroll', record, { passive: true })
      horizontal?.addEventListener('scroll', record, { passive: true })
    }
    // Wait for RootLayout to reset its shared page scroller before restoring.
    const frame = target === 'page' ? requestAnimationFrame(start) : undefined
    if (target !== 'page') start()
    return () => {
      if (frame !== undefined) cancelAnimationFrame(frame)
      capturePosition.current = undefined
      scroller.removeEventListener('scroll', record)
      horizontal?.removeEventListener('scroll', record)
      if (position && (previous || position.scrollTop || position.scrollLeft))
        store.save(locationKey, position, seed.current)
    }
  }, [horizontalRef, isRestoringPages, locationKey, ready, store, target])

  return {
    scrollRef,
    capture: () => capturePosition.current?.(),
    isRestoringPages,
  }
}
