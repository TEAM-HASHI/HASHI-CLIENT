import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { uploadMediaAsset } from '@/shared/api/uploadMediaAsset'
import { toRestaurantPrefillView } from '@/pages/restaurants/restaurantViewModel'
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

vi.mock('@/shared/api/uploadMediaAsset', () => ({ uploadMediaAsset: vi.fn() }))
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

  it('retains saved restaurant and menu associations across reload, blocks URL-only menu loss and saves READY replacements', async () => {
    const user = userEvent.setup()
    const update = vi.fn()
    vi.mocked(useUpdateRestaurantMutation).mockReturnValue(
      mutation(update) as unknown as ReturnType<
        typeof useUpdateRestaurantMutation
      >,
    )
    const data = toRestaurantPrefillView({
      listItem: null,
      storeInformation: {},
      summary: {
        restaurantId: 12,
        imageUrls: ['https://cdn.example/old'],
        heroImages: [
          { restaurantImageId: 12, legacyUrl: 'https://cdn.example/old' },
          {
            restaurantImageId: 13,
            image: {
              status: 'READY',
              assetId: 'previous',
              defaultSource: { url: 'https://cdn.example/previous' },
            },
          },
        ],
      },
      menus: [
        {
          menuId: 71,
          name: '스시',
          description: 'A',
          currency: 'JPY',
          price: 100,
          imageUrl: 'https://cdn.example/legacy',
        },
        {
          menuId: 72,
          name: '라멘',
          description: 'B',
          currency: 'JPY',
          price: 200,
          listImage: {
            assetId: 'existing',
            status: 'READY',
            defaultSource: { url: 'https://cdn.example/current' },
          },
        },
      ],
    })
    const prefill = (view: typeof data) =>
      vi.mocked(useRestaurantPrefillQuery).mockReturnValue({
        data: view,
        isSuccess: true,
      } as unknown as ReturnType<typeof useRestaurantPrefillQuery>)
    prefill(data)
    const upload = vi.mocked(uploadMediaAsset)
    let finish!: (id: string) => void
    upload.mockResolvedValueOnce('restaurant').mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve
      }),
    )
    const editor = (
      <MemoryRouter>
        <RestaurantsPage />
      </MemoryRouter>
    )
    const view = render(editor)
    const press = (name: string) =>
      user.click(screen.getByRole('button', { name }))
    await press('수정')
    await press('다음')
    await user.click(
      screen.getByRole('checkbox', { name: /식당 이미지 전체 교체/ }),
    )
    expect(
      screen.getByAltText('기존 식당 이미지 1 상세 미리보기'),
    ).toHaveAttribute('src', 'https://cdn.example/old')
    await press('기존 식당 이미지 2 삭제')
    const file = new File(['image'], 'add.png', { type: 'image/png' })
    await user.upload(screen.getByLabelText('식당 이미지 선택'), file)
    await press('add.png 앞으로 이동')
    prefill({ ...data, images: [] })
    view.rerender(
      <MemoryRouter>
        <RestaurantsPage />
      </MemoryRouter>,
    )
    await press('다음')
    await press('다음')
    await user.click(screen.getByRole('checkbox', { name: /메뉴 전체 교체/ }))
    expect(screen.getByAltText('스시 기존 메뉴 이미지')).toHaveAttribute(
      'src',
      'https://cdn.example/legacy',
    )
    await press('변경사항 저장')
    expect(update).not.toHaveBeenCalled()
    await user.upload(screen.getByLabelText('스시 메뉴 이미지'), file)
    await user.type(screen.getAllByLabelText('메뉴명')[0], ' 세트')
    await press('변경사항 저장')
    expect(update).not.toHaveBeenCalled()
    await act(async () => finish('new-menu'))
    await press('변경사항 저장')
    expect(update).toHaveBeenCalledExactlyOnceWith(
      {
        restaurantId: 12,
        input: {
          images: [{ imageAssetId: 'restaurant' }, { restaurantImageId: 12 }],
          menus: [
            {
              menuId: 71,
              name: '스시 세트',
              description: 'A',
              imageAssetId: 'new-menu',
              priceCurrency: 'JPY',
              priceAmount: 100,
              main: false,
            },
            {
              menuId: 72,
              name: '라멘',
              description: 'B',
              imageAssetId: 'existing',
              priceCurrency: 'JPY',
              priceAmount: 200,
              main: false,
            },
          ],
        },
      },
      expect.anything(),
    )
    expect(upload.mock.calls.map(([, purpose]) => purpose)).toEqual([
      'RESTAURANT',
      'RESTAURANT_MENU',
    ])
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
