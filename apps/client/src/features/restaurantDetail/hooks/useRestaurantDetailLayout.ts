import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { getPageScrollTarget } from '@/shared/utils/pageScroll'

import {
  RESTAURANT_DETAIL_HEADER_HEIGHT,
  RESTAURANT_DETAIL_TAB_BAR_HEIGHT,
} from '@/features/restaurantDetail/constants/restaurantDetailLayout'

const useMeasuredHeight = (minimumHeight: number) => {
  const [element, setElement] = useState<HTMLDivElement | null>(null)
  const [height, setHeight] = useState(minimumHeight)
  const getHeight = useCallback(
    () => Math.max(minimumHeight, element?.getBoundingClientRect().height ?? 0),
    [element, minimumHeight],
  )

  useLayoutEffect(() => {
    if (!element) return

    const measure = () => setHeight(getHeight())
    measure()

    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [element, getHeight])

  return [setElement, height, getHeight] as const
}

export const useRestaurantDetailLayout = () => {
  const [headerRef, headerHeight, getHeaderHeight] = useMeasuredHeight(
    RESTAURANT_DETAIL_HEADER_HEIGHT,
  )
  const [tabBarRef, tabBarHeight] = useMeasuredHeight(
    RESTAURANT_DETAIL_TAB_BAR_HEIGHT,
  )
  const markerRef = useRef<HTMLDivElement>(null)
  const [isTabBarFixed, setIsTabBarFixed] = useState(false)

  useLayoutEffect(() => {
    const handleScroll = () => {
      const marker = markerRef.current

      if (!marker) {
        return
      }

      // scrollTo can round its destination to a whole device pixel.
      setIsTabBarFixed(marker.getBoundingClientRect().top <= headerHeight + 1)
    }

    handleScroll()
    const scrollTarget = getPageScrollTarget()
    scrollTarget.addEventListener('scroll', handleScroll, { passive: true })
    window.addEventListener('resize', handleScroll)

    return () => {
      scrollTarget.removeEventListener('scroll', handleScroll)
      window.removeEventListener('resize', handleScroll)
    }
  }, [headerHeight])

  return {
    headerRef,
    headerHeight,
    getHeaderHeight,
    tabBarRef,
    tabBarHeight,
    isTabBarFixed,
    markerRef,
  }
}
