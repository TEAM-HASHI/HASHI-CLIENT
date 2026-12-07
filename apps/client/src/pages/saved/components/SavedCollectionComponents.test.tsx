import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  mapCollectionSummary,
  mapSavedRestaurant,
} from '@/features/collection/utils/collectionReadAdapters'
import { CollectionEditMenu } from '@/pages/saved/components/CollectionDropdown'
import { CollectionListRow } from '@/pages/saved/components/CollectionListRow'
import { SavedRestaurantRow } from '@/pages/saved/components/SavedRestaurantRow'

afterEach(cleanup)

describe('서버 응답 목록 표시', () => {
  it('없는 공개 여부와 저장 수를 비공개·0개로 표시하지 않는다', () => {
    const collection = mapCollectionSummary({ collectionId: 1, name: '여행' })
    render(
      <ul>
        <CollectionListRow
          collection={collection}
          restaurantCount={collection.savedCount}
          onSelect={vi.fn()}
        />
      </ul>,
    )
    expect(
      screen.getByRole('button', { name: '여행 컬렉션 열기' }),
    ).toBeVisible()
    expect(screen.queryByText('비공개')).not.toBeInTheDocument()
    expect(screen.queryByText('0')).not.toBeInTheDocument()
  })

  it('누락된 평점을 생성하지 않고 식당 ID로 상세 선택을 전달한다', async () => {
    const select = vi.fn()
    render(
      <ul>
        <SavedRestaurantRow
          restaurant={mapSavedRestaurant({
            restaurantId: 8,
            name: '스시',
            area: '도쿄',
          })}
          onSelect={select}
        />
      </ul>,
    )
    expect(screen.queryByText('0.0')).not.toBeInTheDocument()
    expect(screen.getByText('도쿄')).toHaveTextContent(/^도쿄$/)
    await userEvent.click(screen.getByRole('button', { name: '스시 도쿄' }))
    expect(select).toHaveBeenCalledExactlyOnceWith('8')
  })
})

describe('CollectionEditMenu', () => {
  it('바깥 포인터와 Escape로 닫고 키보드로 선택하면 버튼에 포커스를 돌린다', async () => {
    const user = userEvent.setup()
    const onEdit = vi.fn()
    const onDelete = vi.fn()
    render(
      <>
        <CollectionEditMenu name="여행" onEdit={onEdit} onDelete={onDelete} />
        <button>메뉴 밖</button>
      </>,
    )
    const trigger = screen.getByRole('button', { name: '여행 더보기' })

    await user.click(trigger)
    fireEvent.pointerDown(screen.getByRole('button', { name: '메뉴 밖' }))
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()

    await user.click(trigger)
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()

    await user.keyboard('{Enter}')
    const edit = screen.getByRole('menuitem', { name: '수정하기' })
    const remove = screen.getByRole('menuitem', { name: '삭제하기' })
    expect(edit).toHaveFocus()
    await user.keyboard('{End}')
    expect(remove).toHaveFocus()
    await user.keyboard('{Home}')
    expect(edit).toHaveFocus()
    await user.keyboard('{ArrowDown}')
    expect(remove).toHaveFocus()
    await user.keyboard('{ArrowUp}{Enter}')

    expect(onEdit).toHaveBeenCalledOnce()
    expect(onDelete).not.toHaveBeenCalled()
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
  })

  it('다른 메뉴 항목을 터치하다 포커스 대상이 사라져도 선택한 동작을 실행한다', async () => {
    const onShare = vi.fn()
    render(
      <CollectionEditMenu
        name="여행"
        shareInMenu
        onEdit={vi.fn()}
        onShare={onShare}
      />,
    )
    await userEvent.click(screen.getByRole('button', { name: '여행 더보기' }))
    const item = screen.getByRole('menuitem', { name: '공유하기' })
    fireEvent.pointerDown(item, { pointerType: 'touch' })
    fireEvent.blur(screen.getByRole('menuitem', { name: '수정하기' }), {
      relatedTarget: null,
    })
    fireEvent.pointerUp(item, { pointerType: 'touch' })
    fireEvent.click(item)

    expect(onShare).toHaveBeenCalledOnce()
  })

  it('Tab으로 메뉴 안에서 이동할 때는 유지하고 페이지를 벗어나면 닫는다', async () => {
    const user = userEvent.setup()
    render(
      <CollectionEditMenu name="여행" onEdit={vi.fn()} onDelete={vi.fn()} />,
    )
    const trigger = screen.getByRole('button', { name: '여행 더보기' })
    await user.click(trigger)
    await user.tab()
    const lastItem = screen.getByRole('menuitem', { name: '삭제하기' })
    expect(lastItem).toHaveFocus()

    expect(fireEvent.keyDown(lastItem, { key: 'Tab' })).toBe(true)
    fireEvent.blur(lastItem, { relatedTarget: null })

    expect(trigger).toHaveAttribute('aria-expanded', 'false')
  })
})
