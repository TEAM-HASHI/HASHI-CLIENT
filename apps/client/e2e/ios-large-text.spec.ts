import { expect, test, type Page } from '@playwright/test'

const restaurant = {
  restaurantId: 10,
  name: '아주 긴 이름을 가진 식당 도쿄 긴자 본점',
  address: '도쿄 긴자',
  imageUrls: [],
  reservationFee: 4000,
  reviewCount: 120,
}
const menus = Array.from({ length: 10 }, (_, index) => ({
  menuId: index + 1,
  name: `메뉴 ${index + 1}`,
  currency: 'JPY',
  price: 1000,
}))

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
    '/api/v1/restaurants/10/menus': { content: menus, hasNext: false },
    '/api/v1/restaurants/10/menus/6': menus[5],
    '/api/v1/restaurants/recommendations/random': restaurant,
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

test('고정 메뉴 헤더와 탭은 웹에서 기존 높이를 유지하고 앱에서 함께 줄어든다', async ({
  page,
}) => {
  await mockApi(page)
  await page.setViewportSize({ width: 393, height: 852 })
  await page.goto('/restaurants/10/menus/6')
  const header = page.getByTestId('restaurant-menu-detail-fixed-header')
  const tabs = page.getByTestId('restaurant-menu-detail-tab-fixed-container')
  const spacer = page.getByTestId('restaurant-menu-detail-fixed-spacer')
  const back = header.getByRole('button', { name: '뒤로가기' })
  await expect(header).toBeVisible()

  const offsets = async () => {
    const [headerBox, tabsBox, spacerBox, backBox] = await Promise.all(
      [header, tabs, spacer, back].map((locator) => locator.boundingBox()),
    )
    if (!headerBox || !tabsBox || !spacerBox || !backBox) return null
    return {
      header: headerBox.height,
      tabsTop: tabsBox.y - headerBox.y,
      spacer: spacerBox.height,
      backTop: backBox.y - headerBox.y,
    }
  }
  const web = await offsets()
  expect(web).toMatchObject({ header: 77, tabsTop: 77, spacer: 127 })
  if (!web) throw new Error('Expected the web header and tabs to be rendered')

  await page.evaluate(() => {
    document.documentElement.dataset.hashiApp = ''
  })
  await expect.poll(offsets).toEqual({
    header: 61,
    tabsTop: 61,
    spacer: 111,
    backTop: web.backTop - 16,
  })
})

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

for (const path of ['/restaurants/10', '/restaurants/today']) {
  test(`큰 글자에서도 ${path}의 고정 헤더·탭이 겹치지 않고 메뉴 복귀 위치가 유지된다`, async ({
    page,
  }) => {
    await mockApi(page)
    await page.setViewportSize({ width: 393, height: 852 })
    await page.goto(path)

    const header = page.getByTestId('restaurant-detail-fixed-header')
    const tabs = page.getByTestId('restaurant-detail-tab-sticky-container')
    await expect(header).toBeVisible()
    expect((await header.boundingBox())?.height).toBe(75)
    expect((await tabs.boundingBox())?.height).toBe(50)

    await page.evaluate(() => {
      document.documentElement.dataset.hashiApp = ''
    })
    await expect.poll(async () => (await header.boundingBox())?.height).toBe(59)
    await setTextScale(page, 3.143)
    await expect
      .poll(async () => (await header.boundingBox())?.height)
      .toBeGreaterThan(75)
    await tabs.getByRole('tab', { name: '메뉴', exact: true }).click()
    const panel = page.getByRole('tabpanel', { name: '메뉴' })
    await expect(panel.getByRole('button', { name: /메뉴 1\b/ })).toBeVisible()
    await tabs.evaluate((element) => {
      const scrollTarget =
        document.querySelector<HTMLElement>('[data-page-scroll]') ?? window
      scrollTarget.scrollBy({
        top: Math.max(0, element.getBoundingClientRect().top) + 40,
        behavior: 'instant',
      })
    })
    await expect(tabs).toHaveAttribute('data-fixed', 'true')

    const assertOffsets = () =>
      expect
        .poll(async () => {
          const headerBox = await header.boundingBox()
          const tabsBox = await tabs.boundingBox()
          if (!headerBox || !tabsBox) return null
          const panelOffset = await panel.evaluate((element) =>
            parseFloat(getComputedStyle(element).scrollMarginTop),
          )
          return {
            aligned: Math.abs(tabsBox.y - (headerBox.y + headerBox.height)) < 1,
            panelAligned:
              Math.abs(panelOffset - (headerBox.height + tabsBox.height)) < 1,
            tabsExpanded: tabsBox.height > 50,
          }
        })
        .toEqual({ aligned: true, panelAligned: true, tabsExpanded: true })
    await assertOffsets()

    const menu = panel.getByRole('button', { name: /메뉴 6/ })
    const readScroll = () =>
      page.evaluate(
        () =>
          document.querySelector('[data-page-scroll]')?.scrollTop ??
          window.scrollY,
      )
    await menu.scrollIntoViewIfNeeded()
    const scrollBefore = await readScroll()
    expect(scrollBefore).toBeGreaterThan(0)
    await menu.click()
    await expect(page).toHaveURL(/\/restaurants\/10\/menus\/6$/)
    await page
      .getByTestId('restaurant-menu-detail-fixed-header')
      .getByRole('button', { name: '뒤로가기', exact: true })
      .click()
    await expect.poll(() => new URL(page.url()).pathname).toBe(path)
    await expect(
      tabs.getByRole('tab', { name: '메뉴', exact: true }),
    ).toHaveAttribute('aria-selected', 'true')
    await expect.poll(readScroll).toBe(scrollBefore)
    await assertOffsets()
  })
}
