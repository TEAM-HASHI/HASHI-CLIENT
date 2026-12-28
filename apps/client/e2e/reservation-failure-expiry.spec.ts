import { expect, test, type Page } from '@playwright/test'

const reservation = {
  reservationId: 12,
  reservationType: 'STANDARD',
  reservationStatus: 'FAILED',
  reserverName: '이하시',
  restaurantId: 34,
  restaurantName: '스시 하시 긴자점',
  restaurantArea: '도쿄',
  restaurantFoodCategory: '스시',
  reservedAt: '2030-11-12T18:00:00',
  adultCount: 2,
  teenCount: 0,
  childCount: 0,
}

const mockApi = async (page: Page) => {
  const fixtures: Record<string, unknown> = {
    '/api/v1/auth/me': { role: 'USER', subjectId: 1 },
    '/api/v1/auth/reissue': null,
    '/api/v1/magazines/banners': { banners: [] },
    '/api/v1/restaurants': { content: [], hasNext: false },
    '/api/v1/notifications/unread': { hasUnread: false },
    '/api/v1/reservations/12': reservation,
    '/api/v1/reservations/12/alternatives': {
      reservation,
      alternatives: { restaurants: [] },
      expired: true,
      sameRestaurantAvailable: false,
      rejectedTimes: [],
    },
  }
  await page.route('**/api/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (!(path in fixtures)) return route.abort()
    await route.fulfill({
      headers:
        path === '/api/v1/auth/reissue'
          ? {
              Authorization: 'Bearer browser-test-session',
              'Access-Control-Expose-Headers': 'Authorization',
            }
          : {},
      json: {
        success: true,
        code: 'SUCCESS',
        message: 'ok',
        data: fixtures[path],
      },
    })
  })
}

for (const width of [320, 393, 430]) {
  test.describe(`${width}px 예약 실패·대안 만료 QA`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width, height: 852 })
      await mockApi(page)
    })

    test('예약 실패의 다른 식당 찾아보기는 홈으로 이동한다', async ({
      page,
    }) => {
      await page.goto('/reservations/12/failure')
      await expect(
        page.getByRole('heading', { name: '이번 예약은 진행이 어려워요' }),
      ).toBeVisible()
      await expect(page.getByText(reservation.restaurantName)).toBeVisible()
      await expect(page.getByRole('button', { name: '문의하기' })).toBeVisible()
      await page.screenshot({ path: test.info().outputPath('screen.png') })
      await test.info().attach('예약 실패 화면', {
        path: test.info().outputPath('screen.png'),
        contentType: 'image/png',
      })
      await page.getByRole('button', { name: '다른 식당 찾아보기' }).click()
      await expect(page).toHaveURL('/')
      await expect(
        page.getByRole('link', { name: '알림 보기', exact: true }),
      ).toBeVisible()
    })

    test('만료 안내는 재요청을 숨기고 다른 식당 둘러보기로 홈에 이동한다', async ({
      page,
    }) => {
      await page.goto('/reservations/12/alternatives')
      await expect(
        page.getByRole('heading', { name: '선택 시간이 지났어요.' }),
      ).toBeVisible()
      await expect(
        page.getByText(
          /24시간 안에 대안을 선택하지 않아\s*예약 요청이 자동으로 취소되었어요\./,
        ),
      ).toBeVisible()
      await expect(
        page.getByRole('button', { name: '다른 시간으로 예약하기' }),
      ).toHaveCount(0)
      await expect(page.getByText('이런 식당은 어떠세요?')).toHaveCount(0)
      await page.evaluate(() => document.fonts.ready)
      await page.screenshot({ path: test.info().outputPath('screen.png') })
      await test.info().attach('대안 만료 화면', {
        path: test.info().outputPath('screen.png'),
        contentType: 'image/png',
      })
      await page.getByRole('button', { name: '다른 식당 둘러보기' }).click()
      await expect(page).toHaveURL('/')
      await expect(
        page.getByRole('link', { name: '알림 보기', exact: true }),
      ).toBeVisible()
    })
  })
}
