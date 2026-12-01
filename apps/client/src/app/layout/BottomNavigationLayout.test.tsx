import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom'
import { BottomNavigationLayout } from '@/app/layout/BottomNavigationLayout'
const auth = vi.hoisted(() => ({ isAuthenticated: false }))
vi.mock('@/shared/hooks/useAuthStatus', () => ({ useAuthStatus: () => auth }))
beforeEach(() => {
  auth.isAuthenticated = false
})

const State = () => {
  const location = useLocation()
  return <output>{JSON.stringify(location.state)}</output>
}
afterEach(cleanup)
it('only emits a reset when reselecting the active map tab', () => {
  render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route element={<BottomNavigationLayout />}>
          <Route path="*" element={<State />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
  fireEvent.click(screen.getByRole('button', { name: '지도' }))
  expect(screen.getByRole('status')).toHaveTextContent('null')
  fireEvent.click(screen.getByRole('button', { name: '지도' }))
  expect(screen.getByRole('status')).toHaveTextContent('resetMap')
})

it.each([
  ['/notifications', false, true],
  ['/notifications', true, false],
  ['/notifications?tab=notice', false, false],
  ['/notifications/?tab=notice', false, false],
  ['/notifications?tab=notice&notice=1', false, false],
  ['/notifications?previewUser=member', false, false],
  ['/notifications?previewNews=guest', true, true],
  ['/', false, true],
] as const)(
  'bottom menu on %s (authenticated: %s) is visible: %s',
  (entry, authenticated, visible) => {
    auth.isAuthenticated = authenticated
    render(
      <MemoryRouter initialEntries={[entry]}>
        <Routes>
          <Route element={<BottomNavigationLayout />}>
            <Route path="*" element={<State />} />
          </Route>
        </Routes>
      </MemoryRouter>,
    )
    const navigation = screen.queryByRole('navigation', {
      name: '하단 내비게이션',
    })
    if (visible) {
      expect(navigation).toBeVisible()
      if (entry.startsWith('/notifications'))
        expect(screen.getByRole('button', { name: '홈' })).toHaveAttribute(
          'aria-current',
          'page',
        )
    } else expect(navigation).not.toBeInTheDocument()
  },
)
