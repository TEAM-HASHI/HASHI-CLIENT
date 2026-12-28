import { expect, test } from '@playwright/test'

test('저장 탭의 상세 화살표로 돌아오면 기존 목록 이력과 스크롤을 복원한다', async ({
  page,
}) => {
  await page.setViewportSize({ width: 393, height: 852 })
  const collections = Array.from({ length: 24 }, (_, index) => ({
    collectionId: index + 1,
    name: `테스트 컬렉션 ${index + 1}`,
    color: 'RED',
    visibility: 'PRIVATE',
    owner: true,
    savedCount: 0,
  }))

  await page.route('**/api/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    const headers: Record<string, string> = {}
    let data: unknown
    if (path === '/api/v1/auth/reissue') {
      headers.Authorization = 'Bearer browser-test-session'
      data = null
    } else if (path === '/api/v1/auth/me') {
      data = { role: 'USER', subjectId: 1 }
    } else if (path === '/api/v1/collections') {
      data = { collections, totalCount: collections.length, hasNext: false }
    } else if (path === '/api/v1/collections/15') {
      data = collections[14]
    } else if (path.startsWith('/api/v1/collections/15/')) {
      data = { content: [], totalCount: 0, hasNext: false }
    } else {
      await route.abort()
      return
    }
    await route.fulfill({
      headers,
      json: { success: true, code: 'SUCCESS', message: 'ok', data, path },
    })
  })

  await page.goto('/saved')
  const expectCenteredTitle = async (name: string) => {
    const header = page.getByTestId('saved-fixed-header')
    const title = header.getByRole('heading', { name, exact: true })
    await expect(title).toBeVisible()
    await expect
      .poll(() =>
        title.evaluate((element) => {
          const range = document.createRange()
          range.selectNodeContents(element)
          const text = range.getBoundingClientRect()
          const header = element.closest('header')!.getBoundingClientRect()
          return Math.abs(
            text.left + text.width / 2 - (header.left + header.width / 2),
          )
        }),
      )
      .toBeLessThan(1)
  }
  await expectCenteredTitle('저장 컬렉션')
  const row = page.getByRole('button', { name: '테스트 컬렉션 15 컬렉션 열기' })
  const list = page.getByRole('region', { name: '컬렉션 목록', exact: true })
  await row.scrollIntoViewIfNeeded()
  const offset = await list.evaluate((element) => element.scrollTop)
  const entryKey = await page.evaluate(() => history.state.key)
  expect(offset).toBeGreaterThan(0)

  await row.click()
  await expect(page).toHaveURL(/\/saved\/collections\/15$/)
  await expectCenteredTitle('테스트 컬렉션 15')
  const savedHeader = page.getByTestId('saved-fixed-header')
  const title = savedHeader.getByRole('heading', { name: '테스트 컬렉션 15' })
  const back = savedHeader.getByRole('button', {
    name: '컬렉션 목록으로 돌아가기',
  })
  const share = savedHeader.getByRole('button', {
    name: '컬렉션 공유',
    exact: true,
  })
  const menu = savedHeader.getByRole('button', {
    name: '컬렉션 더보기',
    exact: true,
  })
  const expectAlignedTitleRow = () =>
    expect
      .poll(async () => {
        const boxes = await Promise.all(
          [title, back, share, menu].map((item) => item.boundingBox()),
        )
        if (boxes.some((box) => !box)) return Infinity
        const centers = boxes.map((box) => box!.y + box!.height / 2)
        return Math.max(...centers) - Math.min(...centers)
      })
      .toBeLessThan(1)
  await expectAlignedTitleRow()
  await page.evaluate(() => {
    document.documentElement.dataset.hashiApp = ''
  })
  await expectAlignedTitleRow()
  await page.evaluate(() => {
    delete document.documentElement.dataset.hashiApp
  })
  await page.getByRole('button', { name: '컬렉션 목록으로 돌아가기' }).click()

  await expect(page).toHaveURL(/\/saved$/)
  expect(await page.evaluate(() => history.state.key)).toBe(entryKey)
  await expect
    .poll(() => list.evaluate((element) => element.scrollTop))
    .toBe(offset)

  await page.evaluate(() => history.forward())
  await expect(
    page.getByRole('button', { name: '컬렉션 목록으로 돌아가기' }),
  ).toBeVisible()
  await page.evaluate(() => history.back())
  await expect(page).toHaveURL(/\/saved$/)
  await expect
    .poll(() => list.evaluate((element) => element.scrollTop))
    .toBe(offset)
})

test('제품 컬렉션 라우트에서 HTTP 기반 생성·편집·삭제와 실패 복귀를 연결한다', async ({
  page,
}) => {
  await page.setViewportSize({ width: 393, height: 852 })
  let collection: {
    collectionId: number
    name: string
    color: string
    description: string
    visibility: string
    owner: boolean
    savedCount: number
  } | null = null
  let rejectDelete = true
  const writes: string[] = []
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    const method = request.method()
    let data: unknown = null
    const headers: Record<string, string> = {}
    if (path === '/api/v1/auth/reissue')
      headers.Authorization = 'Bearer browser-test-session'
    else if (path === '/api/v1/auth/me') data = { role: 'USER', subjectId: 1 }
    else if (path === '/api/v1/collections' && method === 'GET')
      data = {
        collections: collection ? [collection] : [],
        totalCount: collection ? 1 : 0,
        hasNext: false,
      }
    else if (path === '/api/v1/collections' && method === 'POST') {
      writes.push('create')
      collection = {
        ...request.postDataJSON(),
        collectionId: 42,
        owner: true,
        savedCount: 0,
      }
      data = collection
    } else if (path === '/api/v1/collections/42' && method === 'GET')
      data = collection
    else if (path === '/api/v1/collections/42' && method === 'PATCH') {
      writes.push('update')
      collection = { ...collection!, ...request.postDataJSON() }
      data = collection
    } else if (path === '/api/v1/collections/42' && method === 'DELETE') {
      writes.push('delete')
      if (rejectDelete) {
        rejectDelete = false
        await route.fulfill({
          status: 500,
          json: {
            success: false,
            code: 'COMMON-500',
            message: 'offline',
            data: null,
            path,
            timestamp: '2026-10-20T00:00:00Z',
          },
        })
        return
      }
      collection = null
    } else {
      await route.abort()
      return
    }
    await route.fulfill({
      headers,
      json: { success: true, code: 'SUCCESS', message: 'ok', data },
    })
  })
  await page.goto('/saved')
  await page.getByRole('button', { name: '새 컬렉션 만들기' }).click()
  await expect(page.getByRole('radio', { name: '빨강' })).toBeChecked()
  await page.getByLabel('컬렉션명', { exact: true }).fill('브라우저 여행')
  await page.getByRole('radio', { name: '초록' }).click()
  await expect(page.getByRole('radio', { name: '초록' })).toBeChecked()
  await page.getByRole('button', { name: '만들기', exact: true }).click()
  await expect(
    page.getByRole('button', { name: '브라우저 여행 컬렉션 열기' }),
  ).toBeVisible()
  await page.getByRole('button', { name: '브라우저 여행 더보기' }).click()
  await page.getByRole('menuitem', { name: '수정하기' }).click()
  const nameInput = page.getByLabel('컬렉션명', { exact: true })
  const discard = page.getByRole('alertdialog')
  await nameInput.fill('폐기할 이름')
  await page.evaluate(() => history.back())
  await discard.getByRole('button', { name: '계속하기' }).click()
  await expect(nameInput).toHaveValue('폐기할 이름')
  await page.evaluate(() => history.back())
  await discard.getByRole('button', { name: '뒤로가기' }).click()
  await expect(
    page.getByRole('button', { name: '브라우저 여행 컬렉션 열기' }),
  ).toBeVisible()
  expect(writes).toEqual(['create'])
  await page.getByRole('button', { name: '브라우저 여행 더보기' }).click()
  await page.getByRole('menuitem', { name: '수정하기' }).click()
  await expect(nameInput).toHaveValue('브라우저 여행')
  await page.getByLabel('설명', { exact: true }).fill('설명 수정')
  await page.getByLabel('컬렉션명', { exact: true }).fill('수정한 여행')
  await page.getByRole('button', { name: '저장하기', exact: true }).click()
  await expect(
    page.getByRole('button', { name: '수정한 여행 컬렉션 열기' }),
  ).toBeVisible()
  expect(collection).toMatchObject({ description: '설명 수정', color: 'green' })
  await page.reload()
  await expect(
    page.getByRole('button', { name: '수정한 여행 컬렉션 열기' }),
  ).toBeVisible()
  await page.getByRole('button', { name: '수정한 여행 더보기' }).click()
  await page.getByRole('menuitem', { name: '수정하기' }).click()
  await expect(page.getByLabel('설명', { exact: true })).toHaveValue(
    '설명 수정',
  )
  await expect(page.getByRole('radio', { name: '초록' })).toBeChecked()
  await page.getByRole('button', { name: '뒤로가기' }).click()
  await page.getByRole('button', { name: '수정한 여행 더보기' }).click()
  await page.getByRole('menuitem', { name: '삭제하기' }).click()
  await page.getByRole('button', { name: '삭제하기', exact: true }).click()
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(page.getByRole('alertdialog')).toBeVisible()
  await page.getByRole('button', { name: '삭제하기', exact: true }).click()
  await expect(page.getByRole('alertdialog')).toHaveCount(0)
  await expect(page.getByText('총 0개')).toBeVisible()
  expect(writes).toEqual(['create', 'update', 'delete', 'delete'])
})
