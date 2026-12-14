import { expect, test, type Page } from '@playwright/test'

const restaurant = {
  restaurantId: 10,
  name: '아주 긴 이름을 가진 식당 도쿄 긴자 본점',
  address: '도쿄 긴자',
  imageUrls: [],
  reservationFee: 4000,
  reviewCount: 120,
}

const mockApi = async (page: Page) => {
  const fixtures: Record<string, unknown> = {
    '/api/v1/auth/me': { role: 'USER', subjectId: 1 },
    '/api/v1/auth/reissue': null,
    '/api/v1/restaurants/10/summary': restaurant,
    '/api/v1/restaurants/10/store-information': {
      restaurantId: 10,
      businessHours: [
        'MONDAY',
        'TUESDAY',
        'WEDNESDAY',
        'THURSDAY',
        'FRIDAY',
        'SATURDAY',
        'SUNDAY',
      ].map((dayOfWeek) => ({
        dayOfWeek,
        openTime: '11:00',
        closeTime: '20:00',
        closed: false,
      })),
    },
    '/api/v1/restaurants/save-counts': { restaurants: [] },
    '/api/v1/users/me/restaurant-saves': { restaurants: [] },
  }
  await page.route('**/api/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (!(path in fixtures)) {
      await route.abort()
      return
    }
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

const setTextScale = (page: Page, scale: number) =>
  page.evaluate((value) => {
    const root = document.documentElement
    root.style.setProperty('--hashi-ios-webview-text-scale', String(value))
    root.toggleAttribute('data-hashi-ios-large-text', value > 1)
  }, scale)

for (const [path, width] of [
  ['/reservations/anywhere', 320],
  ['/restaurants/10/reservations/new', 393],
] as const) {
  test(`큰 글자에서도 ${path}의 날짜 숫자가 겹치지 않고 선택된다`, async ({
    page,
  }) => {
    await mockApi(page)
    await page.setViewportSize({ width, height: 852 })
    await page.goto(path)
    const calendar = page.getByRole('region', { name: '달력', exact: true })
    const days = calendar.getByRole('button', { name: /년.*월.*일/ })
    await expect(days.first()).toBeVisible()
    expect((await days.first().boundingBox())?.width).toBe(34)

    await setTextScale(page, 3.143)
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
    await expect
      .poll(() =>
        days.evaluateAll((buttons) => {
          const cells = buttons.map((button) =>
            button.parentElement!.getBoundingClientRect(),
          )
          const labelsFit = buttons.every((button, index) => {
            const range = document.createRange()
            range.selectNodeContents(button)
            const text = range.getBoundingClientRect()
            const cell = cells[index]
            return (
              text.width > 0 &&
              text.left >= cell.left - 1 &&
              text.right <= cell.right + 1 &&
              text.top >= cell.top - 1 &&
              text.bottom <= cell.bottom + 1
            )
          })
          return {
            labelsFit,
            columns: new Set(cells.map((cell) => cell.left)).size,
            expanded: parseFloat(getComputedStyle(buttons[0]).fontSize) > 16,
          }
        }),
      )
      .toEqual({ labelsFit: true, columns: 7, expanded: true })

    await calendar.getByRole('button', { name: '다음 달' }).click()
    const selectableDay = days.filter({ hasText: /^20$/ })
    await selectableDay.click()
    await expect(selectableDay).toHaveAttribute('aria-pressed', 'true')
  })
}
