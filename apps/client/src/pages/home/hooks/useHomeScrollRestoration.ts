import { useLayoutEffect } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

import { getNativeNavigation } from '@/shared/navigation/nativeNavigation'
import { getPageScrollTarget, getPageScrollY } from '@/shared/utils/pageScroll'

const MAX_HOME_ENTRIES = 12
const homePositions = new Map<string, number>()

export const useHomeScrollRestoration = (isLoading: boolean) => {
  const { key } = useLocation()
  const navigationType = useNavigationType()

  useLayoutEffect(() => {
    if (isLoading || !getNativeNavigation()) return
    const scroller = getPageScrollTarget()
    let position: number | undefined
    const record = () => {
      position = Math.max(0, getPageScrollY(scroller))
    }
    const frame = window.requestAnimationFrame(() => {
      if (navigationType === 'POP')
        scroller.scrollTo({
          top: homePositions.get(key) ?? 0,
          behavior: 'instant',
        })
      record()
      scroller.addEventListener('scroll', record, { passive: true })
    })
    return () => {
      window.cancelAnimationFrame(frame)
      scroller.removeEventListener('scroll', record)
      if (position === undefined) return
      homePositions.delete(key)
      homePositions.set(key, position)
      if (homePositions.size > MAX_HOME_ENTRIES)
        homePositions.delete(homePositions.keys().next().value!)
    }
  }, [isLoading, key, navigationType])
}
