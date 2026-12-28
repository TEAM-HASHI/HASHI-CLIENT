import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom'
import { afterEach, describe, expect, it } from 'vitest'

import { useState } from 'react'
import {
  createNotFoundSeoPage,
  createMenuDetailSeoPage,
  createRestaurantDetailSeoPage,
} from '@/shared/seo/pageBuilders'
import { applySeoPage } from '@/shared/seo/seoHead'
import { PageSeo } from '@/shared/seo/PageSeo'
import { SeoProvider } from '@/shared/seo/SeoProvider'

const restaurantPage = createRestaurantDetailSeoPage({
  address: '도쿄도 시부야구',
  cuisine: 'sushi',
  description: '시부야 오마카세',
  id: '123',
  images: ['https://cdn.hashi.kr/123.webp'],
  menus: [],
  name: '스시 하시',
  rating: 4.8,
  reviewCount: 24,
})

const RestaurantRoute = () => {
  const navigate = useNavigate()

  return (
    <>
      <PageSeo page={restaurantPage} />
      <button onClick={() => navigate('/mypage')} type="button">
        마이페이지로 이동
      </button>
    </>
  )
}

const renderSeoRoutes = (initialEntry = '/restaurants/123') =>
  render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <SeoProvider>
        <Routes>
          <Route element={<RestaurantRoute />} path="/restaurants/123" />
          <Route element={<p>마이페이지</p>} path="/mypage" />
        </Routes>
      </SeoProvider>
    </MemoryRouter>,
  )

describe('SeoProvider', () => {
  afterEach(() => {
    cleanup()
    document.head
      .querySelectorAll('[data-hashi-seo]')
      .forEach((element) => element.remove())
    document.title = ''
  })

  it('applies one complete metadata set from the registered page', () => {
    renderSeoRoutes()

    expect(document.title).toBe('스시 하시 | 일본 맛집 정보·메뉴·예약 | HASHI')
    expect(document.querySelector('link[rel="canonical"]')).toHaveAttribute(
      'href',
      'https://www.hashi.kr/restaurants/123',
    )
    expect(document.querySelector('meta[name="robots"]')).toHaveAttribute(
      'content',
      'index, follow',
    )
    expect(document.querySelectorAll('meta[name="description"]')).toHaveLength(
      1,
    )
    expect(
      document.querySelectorAll('script[type="application/ld+json"]'),
    ).toHaveLength(1)
  })

  it('preserves matching prerendered metadata while the initial route is loading', () => {
    document.title = '프리렌더 식당 | HASHI'
    const robots = document.createElement('meta')
    robots.name = 'robots'
    robots.content = 'index, follow'
    robots.setAttribute('data-hashi-seo', '')
    document.head.append(robots)
    const canonical = document.createElement('link')
    canonical.rel = 'canonical'
    canonical.href = 'https://www.hashi.kr/restaurants/123'
    canonical.setAttribute('data-hashi-seo', '')
    document.head.append(canonical)

    render(
      <MemoryRouter initialEntries={['/restaurants/123']}>
        <SeoProvider>
          <p>식당 정보를 불러오는 중</p>
        </SeoProvider>
      </MemoryRouter>,
    )

    expect(document.title).toBe('프리렌더 식당 | HASHI')
    expect(document.querySelector('meta[name="robots"]')).toHaveAttribute(
      'content',
      'index, follow',
    )
    expect(document.querySelector('link[rel="canonical"]')).toHaveAttribute(
      'href',
      'https://www.hashi.kr/restaurants/123',
    )
  })

  it('preserves a noindex menu through initial loading and transient unmount until confirmed 404', () => {
    const page = createMenuDetailSeoPage({
      restaurant: { id: '123', name: '스시 하시' },
      menu: { id: '10', name: '런치 정식', description: '런치 메뉴' },
      otherMenus: [],
    })
    applySeoPage(page)
    const Content = () => {
      const [status, setStatus] = useState('loading')
      return (
        <>
          {status === 'success' ? (
            <PageSeo page={page} />
          ) : status === 'notFound' ? (
            <PageSeo
              page={createNotFoundSeoPage('/restaurants/123/menus/10')}
            />
          ) : (
            <p>대기 또는 일시 오류</p>
          )}
          <button onClick={() => setStatus('success')}>메뉴 준비</button>
          <button onClick={() => setStatus('error')}>메뉴 실패</button>
          <button onClick={() => setStatus('notFound')}>메뉴 삭제</button>
        </>
      )
    }
    render(
      <MemoryRouter initialEntries={['/restaurants/123/menus/10']}>
        <SeoProvider>
          <Content />
        </SeoProvider>
      </MemoryRouter>,
    )
    expect(document.title).toBe('런치 정식 - 스시 하시 | HASHI')
    fireEvent.click(screen.getByText('메뉴 준비'))
    fireEvent.click(screen.getByText('메뉴 실패'))
    expect(document.title).toBe('런치 정식 - 스시 하시 | HASHI')
    expect(document.head.querySelector('meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex, follow',
    )
    fireEvent.click(screen.getByText('메뉴 삭제'))
    expect(document.title).toBe('페이지를 찾을 수 없습니다 | HASHI')
    expect(document.head.querySelector('meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex, nofollow',
    )
  })

  it('drops the previous canonical and schemas on a private route', () => {
    renderSeoRoutes()

    fireEvent.click(screen.getByRole('button', { name: '마이페이지로 이동' }))

    expect(document.title).toBe('HASHI')
    expect(document.querySelector('link[rel="canonical"]')).toHaveAttribute(
      'href',
      'https://www.hashi.kr/mypage',
    )
    expect(document.querySelector('meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex, nofollow',
    )
    expect(
      document.querySelectorAll('script[type="application/ld+json"]'),
    ).toHaveLength(0)
  })
})

it('preserves the last verified page on transient unmount but lets a confirmed 404 override it', () => {
  const Content = () => {
    const [status, setStatus] = useState('success')
    return (
      <>
        {status === 'success' ? (
          <PageSeo page={restaurantPage} />
        ) : status === 'notFound' ? (
          <PageSeo page={createNotFoundSeoPage('/restaurants/123')} />
        ) : (
          <p>일시 오류</p>
        )}
        <button onClick={() => setStatus('error')}>재조회 실패</button>
        <button onClick={() => setStatus('notFound')}>삭제 확인</button>
      </>
    )
  }
  const view = render(
    <MemoryRouter initialEntries={['/restaurants/123']}>
      <SeoProvider>
        <Content />
      </SeoProvider>
    </MemoryRouter>,
  )
  fireEvent.click(screen.getByText('재조회 실패'))
  expect(document.head.querySelector('meta[name="robots"]')).toHaveAttribute(
    'content',
    'index, follow',
  )
  expect(document.title).toContain('스시 하시')
  fireEvent.click(screen.getByText('삭제 확인'))
  expect(document.head.querySelector('meta[name="robots"]')).toHaveAttribute(
    'content',
    'noindex, nofollow',
  )
  view.unmount()
})
