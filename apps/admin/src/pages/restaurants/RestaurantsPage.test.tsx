import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as restaurantForm from '@/pages/restaurants/restaurantForm'
import { restaurantLocationApi } from '@/features/restaurantLocation/api/restaurantLocationApi'
import { AdminApiRequestError } from '@/shared/api/request'
import { MemoryRouter } from 'react-router-dom'
import { RestaurantsPage } from '@/pages/restaurants/RestaurantsPage'
import {
  useCreateRestaurantMutation,
  useDeleteRestaurantMutation,
  useUpdateRestaurantMutation,
} from '@/pages/restaurants/mutations/useRestaurantMutations'
import { useRestaurantCatalogQuery } from '@/pages/restaurants/queries/useRestaurantCatalogQuery'
import { useRestaurantPrefillQuery } from '@/pages/restaurants/queries/useRestaurantPrefillQuery'

vi.mock('@/pages/restaurants/queries/useRestaurantCatalogQuery', () => ({
  useRestaurantCatalogQuery: vi.fn(),
}))
vi.mock('@/pages/restaurants/queries/useRestaurantPrefillQuery', () => ({
  useRestaurantPrefillQuery: vi.fn(),
}))
vi.mock('@/pages/restaurants/mutations/useRestaurantMutations', () => ({
  useCreateRestaurantMutation: vi.fn(),
  useUpdateRestaurantMutation: vi.fn(),
  useDeleteRestaurantMutation: vi.fn(),
}))

const deleteMock = vi.fn()
vi.mock('@/features/mapRegion/components/RestaurantRegionAssignment', () => ({
  RestaurantRegionAssignment: () => null,
}))
vi.mock('@/features/restaurantLocation/api/restaurantLocationApi', () => ({
  restaurantLocationApi: { preview: vi.fn() },
}))
vi.mock(
  '@/features/restaurantLocation/components/RestaurantLocationPanel',
  () => ({
    RestaurantLocationPanel: () => <div>지도 위치 확인</div>,
  }),
)
const mutation = (mutate = vi.fn()) => ({
  mutate,
  reset: vi.fn(),
  isPending: false,
  isError: false,
  error: null,
})

const restaurantPrefill = {
  restaurantId: 12,
  name: '하시 스시',
  localName: 'ハシ寿司',
  summary: '현지 스시 전문점',
  description: '제철 생선을 사용합니다.',
  address: '東京都渋谷区1-1-1',
  area: '시부야',
  genre: 'sushi',
  foodCategory: 'sushi',
  priceCurrency: 'JPY',
  minPrice: 3_000,
  maxPrice: 8_000,
  images: [],
  menus: [],
  hashtags: ['기존태그'],
  curationTypes: [],
  businessHours: [],
}

describe('RestaurantsPage', () => {
  afterEach(() => vi.restoreAllMocks())
  beforeEach(() => {
    deleteMock.mockReset()
    vi.mocked(useRestaurantCatalogQuery).mockReturnValue({
      data: {
        pages: [
          {
            content: [
              {
                restaurantId: 12,
                name: '하시 스시',
                genre: 'sushi',
                foodCategory: 'sushi',
                area: '시부야',
              },
            ],
          },
        ],
      },
      isLoading: false,
      isError: false,
      hasNextPage: false,
      isFetchingNextPage: false,
      refetch: vi.fn(),
      fetchNextPage: vi.fn(),
    } as unknown as ReturnType<typeof useRestaurantCatalogQuery>)
    vi.mocked(useRestaurantPrefillQuery).mockReturnValue({
      isLoading: false,
      isError: false,
      isSuccess: false,
      data: undefined,
    } as unknown as ReturnType<typeof useRestaurantPrefillQuery>)
    vi.mocked(useCreateRestaurantMutation).mockReturnValue(
      mutation() as unknown as ReturnType<typeof useCreateRestaurantMutation>,
    )
    vi.mocked(useUpdateRestaurantMutation).mockReturnValue(
      mutation() as unknown as ReturnType<typeof useUpdateRestaurantMutation>,
    )
    vi.mocked(useDeleteRestaurantMutation).mockReturnValue(
      mutation(deleteMock) as unknown as ReturnType<
        typeof useDeleteRestaurantMutation
      >,
    )
  })

  it('keeps menu editing responsive and protects input on backdrop clicks', async () => {
    vi.spyOn(restaurantForm, 'validateRestaurantForm').mockReturnValue({})
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <RestaurantsPage />
      </MemoryRouter>,
    )
    const click = (name: string) =>
      user.click(screen.getByRole('button', { name }))
    await click('식당 등록')
    for (let i = 0; i < 3; i++) await click('다음')
    await click('메뉴 추가')
    await user.type(screen.getByLabelText('메뉴명'), '스시')
    await click('드로어 닫기')
    await click('계속 작성')
    expect(screen.getByLabelText('메뉴명')).toHaveValue('스시')
  })

  it('renders the published list and opens the four-step create drawer', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <RestaurantsPage />
      </MemoryRouter>,
    )

    expect(screen.getByText('현재 공개 중인 식당')).toBeVisible()
    expect(screen.getByText('하시 스시')).toBeVisible()
    expect(screen.queryByLabelText('Mock 상태')).not.toBeInTheDocument()

    const registerButton = screen.getByRole('button', { name: '식당 등록' })
    expect(
      registerButton.querySelector(':scope > span[aria-hidden="true"] svg'),
    ).not.toBeNull()
    expect(registerButton.querySelector('.min-w-0.truncate svg')).toBeNull()

    await user.click(registerButton)

    expect(screen.getByRole('dialog')).toBeVisible()
    expect(
      screen.queryByText('백엔드 등록 규칙에 맞춰 4단계로 입력합니다.'),
    ).not.toBeInTheDocument()
    expect(screen.getByText('1. 기본 정보')).toBeVisible()
    expect(screen.getByText('4. 메뉴·노출')).toBeVisible()
    expect(
      screen.getAllByRole('button', { name: /장르|음식 카테고리/ }).length,
    ).toBeGreaterThan(0)
  })

  it('keeps comma-separated hashtags visible while editing', async () => {
    const user = userEvent.setup()
    vi.mocked(useRestaurantPrefillQuery).mockReturnValue({
      isLoading: false,
      isError: false,
      isSuccess: true,
      data: restaurantPrefill,
    } as unknown as ReturnType<typeof useRestaurantPrefillQuery>)

    render(
      <MemoryRouter>
        <RestaurantsPage />
      </MemoryRouter>,
    )

    await user.click(screen.getByRole('button', { name: '수정' }))
    await user.click(screen.getByRole('button', { name: '다음' }))
    await user.click(screen.getByRole('button', { name: '다음' }))
    await user.click(screen.getByRole('button', { name: '다음' }))
    await user.click(
      screen.getByRole('checkbox', { name: /해시태그 전체 교체/ }),
    )

    const hashtagInput = screen.getByRole('textbox', { name: '해시태그' })
    await user.clear(hashtagInput)
    await user.type(hashtagInput, '스시, 현지인맛집')

    expect(hashtagInput).toHaveValue('스시, 현지인맛집')
  })

  it('supports soft delete by direct numeric ID', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <RestaurantsPage />
      </MemoryRouter>,
    )

    await user.type(screen.getByLabelText('식당 ID'), '91')
    await user.click(screen.getByRole('button', { name: 'ID로 비공개 처리' }))
    expect(screen.getByText(/소프트 삭제/)).toBeVisible()
    await user.click(
      within(screen.getByRole('alertdialog')).getByRole('button', {
        name: '비공개 처리',
      }),
    )

    expect(deleteMock).toHaveBeenCalledWith(91, expect.any(Object))
  })

  it('submits the preview token with identical normalized inputs and preserves the form after a token conflict', async () => {
    vi.spyOn(restaurantForm, 'validateRestaurantForm').mockReturnValue({})
    vi.mocked(restaurantLocationApi.preview)
      .mockReset()
      .mockResolvedValue({
        candidates: [
          {
            displayName: '확인한 매장',
            address: '東京都',
            latitude: 35.68,
            longitude: 139.76,
            selectionToken: 'creation-token',
            selectionExpiresAt: new Date(Date.now() + 600_000).toISOString(),
          },
        ],
      })
    const create = vi.fn()
    vi.mocked(useCreateRestaurantMutation).mockReturnValue(
      mutation(create) as unknown as ReturnType<
        typeof useCreateRestaurantMutation
      >,
    )
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <RestaurantsPage />
      </MemoryRouter>,
    )
    await user.click(screen.getByRole('button', { name: '식당 등록' }))
    await user.type(screen.getByRole('textbox', { name: '식당명' }), ' 하시 ')
    await user.type(screen.getByRole('textbox', { name: '현지명' }), ' ハシ ')
    await user.type(
      screen.getByRole('textbox', { name: '주소' }),
      ' 東京都 1F ',
    )
    expect(restaurantLocationApi.preview).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: '위치 미리보기' }))
    await user.click(
      await screen.findByRole('button', { name: '이 장소 선택' }),
    )
    expect(restaurantLocationApi.preview).toHaveBeenCalledWith(
      { name: '하시', localName: 'ハシ', address: '東京都 1F' },
      expect.any(AbortSignal),
    )
    await user.click(screen.getByRole('button', { name: '다음' }))
    await user.type(
      screen.getByRole('spinbutton', { name: '최소 가격' }),
      '100',
    )
    await user.type(
      screen.getByRole('spinbutton', { name: '최대 가격' }),
      '200',
    )
    await user.click(screen.getByRole('button', { name: '다음' }))
    await user.click(screen.getByRole('button', { name: '다음' }))
    await user.click(screen.getByRole('button', { name: '식당 등록 완료' }))
    expect(create.mock.calls[0][0]).toMatchObject({
      name: '하시',
      localName: 'ハシ',
      address: '東京都 1F',
      locationSelectionToken: 'creation-token',
    })
    await act(async () =>
      create.mock.calls[0][1].onError(
        new AdminApiRequestError(409, {
          success: false,
          code: 'RESTAURANT-028',
          message: '위치 선택 충돌',
          data: null,
          path: '',
          timestamp: '',
        }),
      ),
    )
    expect(screen.getByRole('textbox', { name: '주소' })).toHaveValue(
      ' 東京都 1F ',
    )
    expect(screen.queryByText(/선택한 장소:/)).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '다음' }))
    expect(screen.getByRole('spinbutton', { name: '최소 가격' })).toHaveValue(
      100,
    )
    await user.click(screen.getByRole('button', { name: '다음' }))
    await user.click(screen.getByRole('button', { name: '다음' }))
    await user.click(screen.getByRole('button', { name: '식당 등록 완료' }))
    expect(create.mock.calls[1][0]).not.toHaveProperty('locationSelectionToken')
  })
})
