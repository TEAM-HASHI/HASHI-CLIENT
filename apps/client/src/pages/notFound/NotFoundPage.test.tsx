import '@testing-library/jest-dom/vitest'

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ROUTES } from '@/app/router/path'
import { NotFoundPage } from '@/pages/notFound/NotFoundPage'
import { SeoProvider } from '@/shared/seo/SeoProvider'

const { mockNavigate } = vi.hoisted(() => ({
  mockNavigate: vi.fn(),
}))

vi.mock('react-router-dom', async () => {
  const actual =
    await vi.importActual<typeof import('react-router-dom')>('react-router-dom')

  return {
    ...actual,
    useNavigate: () => mockNavigate,
  }
})

describe('NotFoundPage', () => {
  afterEach(() => {
    cleanup()
    document.head
      .querySelectorAll('[data-hashi-seo]')
      .forEach((element) => element.remove())
    document.title = ''
    mockNavigate.mockClear()
  })

  it('keeps reduced-motion artwork and not-found metadata together', () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/missing-page']}>
        <SeoProvider>
          <NotFoundPage />
        </SeoProvider>
      </MemoryRouter>,
    )
    expect(container.querySelector('picture source')).toHaveAttribute(
      'media',
      '(prefers-reduced-motion: reduce)',
    )
    expect(container.querySelector('picture img')).toBeInTheDocument()
    expect(document.title).toBe('페이지를 찾을 수 없습니다 | HASHI')
    expect(document.querySelector('meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex, nofollow',
    )
    expect(document.querySelector('link[rel="canonical"]')).toHaveAttribute(
      'href',
      'https://www.hashi.kr/missing-page',
    )
  })

  it('renders the guidance and navigates home', () => {
    render(
      <MemoryRouter>
        <NotFoundPage />
      </MemoryRouter>,
    )

    expect(screen.getByText(/요청하신 페이지가 사라졌거나/)).toBeInTheDocument()

    const homeButton = screen.getByRole('button', {
      name: '홈으로 돌아가기',
    })

    fireEvent.click(homeButton)

    expect(mockNavigate).toHaveBeenCalledWith(ROUTES.home)
  })
})
