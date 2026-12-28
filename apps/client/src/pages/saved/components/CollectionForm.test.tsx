import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { useState, type ComponentProps, type ReactElement } from 'react'
import { CollectionForm } from '@/pages/saved/components/CollectionForm'
import { normalizeCollectionDraft } from '@/pages/saved/utils/collectionDraft'
import { ApiError } from '@/shared/api/apiError'
import { NATIVE_BACK_EVENT } from '@/shared/navigation/nativeNavigation'

const existingCollection = {
  id: '8',
  name: '2026 도쿄 봄 여행',
  description: '여행 전에 저장한 맛집 중 꼭 가보고 싶은 곳',
  isPublic: true,
  color: 'red',
  coverImages: [null, null, null],
} satisfies NonNullable<ComponentProps<typeof CollectionForm>['collection']>
const existingCollections = [existingCollection]

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})
const renderForm = (element: ReactElement, withForwardEntry = false) => {
  const router = createMemoryRouter(
    [
      { path: '/form', element },
      { path: '/previous', element: <div /> },
      { path: '/next', element: <div>다음 화면</div> },
    ],
    {
      initialEntries: [
        '/previous',
        '/form',
        ...(withForwardEntry ? ['/next'] : []),
      ],
      initialIndex: 1,
    },
  )
  render(<RouterProvider router={router} />)
  return router
}
describe('CollectionForm', () => {
  it.each([undefined, existingCollection])(
    'keeps an edited draft when device back is cancelled',
    (collection) => {
      vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(
        'HASHINavigation/1',
      )
      vi.stubGlobal('ReactNativeWebView', { postMessage: vi.fn() })
      const onClose = vi.fn()
      renderForm(
        <CollectionForm
          collections={existingCollections}
          collection={collection}
          onSubmit={vi.fn()}
          onClose={onClose}
        />,
      )
      const name = screen.getByLabelText('컬렉션명')
      fireEvent.change(name, { target: { value: '기기에서 입력한 이름' } })
      expect(
        fireEvent(window, new Event(NATIVE_BACK_EVENT, { cancelable: true })),
      ).toBe(false)
      const dialog = screen.getByRole('alertdialog')
      fireEvent.click(within(dialog).getByRole('button', { name: '계속하기' }))
      expect(name).toHaveValue('기기에서 입력한 이름')
      expect(onClose).not.toHaveBeenCalled()
    },
  )
  it('서버 응답을 기다리며 중복 제출을 막고 실패한 입력으로 재시도한 뒤 성공할 때만 복귀한다', async () => {
    let rejectRequest!: (error: Error) => void
    const pending = new Promise<void>((_, reject) => {
      rejectRequest = reject
    })
    const onSubmit = vi
      .fn()
      .mockReturnValueOnce(pending)
      .mockResolvedValueOnce(undefined)
    const onSubmitSuccess = vi.fn()
    renderForm(
      <CollectionForm
        collections={[]}
        onSubmit={onSubmit}
        onSubmitSuccess={onSubmitSuccess}
        onClose={vi.fn()}
      />,
    )
    const name = screen.getByLabelText('컬렉션명')
    const description = screen.getByLabelText('설명')
    fireEvent.change(name, { target: { value: '새 여행' } })
    fireEvent.change(description, { target: { value: '저장할 설명' } })
    fireEvent.click(screen.getByRole('radio', { name: '빨강' }))
    const form = name.closest('form')!
    fireEvent.submit(form)
    fireEvent.submit(form)
    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(onSubmitSuccess).not.toHaveBeenCalled()
    expect(name).toBeDisabled()
    expect(screen.getByRole('button', { name: '비공개' })).toBeDisabled()
    await act(async () => {
      rejectRequest(new Error('network failure'))
    })
    expect(name).toHaveValue('새 여행')
    expect(description).toHaveValue('저장할 설명')
    expect(screen.getByRole('alert')).toBeVisible()
    expect(screen.getByRole('button', { name: '만들기' })).toBeEnabled()
    fireEvent.submit(form)
    await act(async () => {})
    expect(onSubmit).toHaveBeenCalledTimes(2)
    expect(onSubmitSuccess).toHaveBeenCalledOnce()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: '만들기' })).toBeDisabled()
  })

  it('서버 중복 이름 오류를 기존 이름 안내에 표시하고 이름을 고치면 해제한다', async () => {
    const onSubmit = vi.fn().mockRejectedValue(
      new ApiError(
        {
          success: false,
          code: 'USER-007',
          message: 'duplicate',
          data: null,
          timestamp: '2026-10-20T00:00:00',
          path: '/api/v1/collections',
        },
        409,
      ),
    )
    renderForm(
      <CollectionForm collections={[]} onSubmit={onSubmit} onClose={vi.fn()} />,
    )
    const name = screen.getByLabelText('컬렉션명')
    fireEvent.change(name, { target: { value: '같은 이름' } })
    fireEvent.click(screen.getByRole('radio', { name: '빨강' }))
    await act(async () => {
      fireEvent.submit(name.closest('form')!)
    })
    expect(name).toHaveValue('같은 이름')
    expect(name).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByText('중복된 컬렉션명입니다.')).toBeVisible()
    expect(screen.getByRole('button', { name: '만들기' })).toBeDisabled()
    fireEvent.change(name, { target: { value: '다른 이름' } })
    expect(screen.queryByText('중복된 컬렉션명입니다.')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: '만들기' })).toBeEnabled()
  })

  it('수정 요청 중 뒤로가기를 막고 성공한 뒤에는 폐기 확인 없이 복귀한다', async () => {
    let completeRequest!: () => void
    const pending = new Promise<void>((resolve) => {
      completeRequest = resolve
    })
    const router = renderForm(
      <CollectionForm
        collection={existingCollection}
        collections={existingCollections}
        onSubmit={() => pending}
        onSubmitSuccess={() => {
          void router.navigate(-1)
        }}
        onClose={vi.fn()}
      />,
    )
    fireEvent.change(screen.getByLabelText('컬렉션명'), {
      target: { value: '수정할 이름' },
    })
    fireEvent.click(screen.getByRole('button', { name: '저장하기' }))
    await act(async () => {
      await router.navigate(-1)
    })
    expect(router.state.location.pathname).toBe('/form')
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    await act(async () => {
      completeRequest()
    })
    expect(router.state.location.pathname).toBe('/previous')
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })

  it('설명 Enter는 줄바꿈하지 않고 붙여넣은 개행은 공백으로 바꿔 제출한다', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    renderForm(
      <CollectionForm collections={[]} onSubmit={onSubmit} onClose={vi.fn()} />,
    )
    await user.type(screen.getByLabelText('컬렉션명'), '새 여행')
    await user.click(screen.getByRole('radio', { name: '빨강' }))
    const description = screen.getByLabelText('설명')
    await user.type(description, '첫 설명{Enter}')
    expect(description).toHaveValue('첫 설명')
    await user.clear(description)
    await user.paste('첫 줄\r\n둘째 줄\n셋째 줄')
    expect(description).toHaveValue('첫 줄 둘째 줄 셋째 줄')
    expect(screen.getByText('/30').parentElement).toHaveTextContent('13/30')
    await user.click(screen.getByRole('button', { name: '만들기' }))
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ description: '첫 줄 둘째 줄 셋째 줄' }),
    )
  })

  it('생성 후 화면 전환을 기다리는 동안 자기 자신을 중복으로 안내하지 않는다', () => {
    const CreateForm = () => {
      const [createdName, setCreatedName] = useState('')
      return (
        <>
          <CollectionForm
            collections={
              createdName
                ? [{ id: '42', name: createdName }, ...existingCollections]
                : existingCollections
            }
            onClose={() => {}}
            onSubmit={(draft) =>
              setCreatedName(normalizeCollectionDraft(draft).name)
            }
          />
          <output aria-label="생성 결과">{createdName}</output>
        </>
      )
    }
    renderForm(<CreateForm />)
    fireEvent.change(screen.getByLabelText('컬렉션명'), {
      target: { value: '새 여행' },
    })
    fireEvent.click(screen.getByRole('radio', { name: '빨강' }))
    fireEvent.click(screen.getByRole('button', { name: '만들기' }))

    expect(screen.getByLabelText('생성 결과')).toHaveTextContent('새 여행')
    expect(screen.queryByText('중복된 컬렉션명입니다.')).not.toBeInTheDocument()
    expect(screen.getByLabelText('컬렉션명')).toHaveAttribute(
      'aria-invalid',
      'false',
    )
    expect(screen.getByRole('button', { name: '만들기' })).toBeDisabled()
  })

  it('수정 중 일반 PUSH 이동은 이탈 확인이나 저장 없이 진행한다', async () => {
    const onSubmit = vi.fn()
    const router = renderForm(
      <CollectionForm
        collection={existingCollection}
        collections={existingCollections}
        onSubmit={onSubmit}
        onClose={vi.fn()}
      />,
    )
    fireEvent.change(screen.getByLabelText('컬렉션명'), {
      target: { value: '수정 원문' },
    })
    expect(screen.getByRole('button', { name: '저장하기' })).toBeEnabled()

    await act(async () => {
      await router.navigate('/next')
    })

    expect(screen.getByText('다음 화면')).toBeVisible()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('수정 중에도 브라우저 앞으로가기는 차단하지 않는다', async () => {
    const previousHistoryState = window.history.state
    try {
      window.history.replaceState({ idx: 1 }, '')
      const router = renderForm(
        <CollectionForm
          collection={existingCollection}
          collections={existingCollections}
          onSubmit={vi.fn()}
          onClose={vi.fn()}
        />,
        true,
      )
      fireEvent.change(screen.getByLabelText('컬렉션명'), {
        target: { value: '수정 원문' },
      })
      window.history.replaceState({ idx: 2 }, '')
      await act(async () => {
        await router.navigate(1)
      })
      expect(router.state.location.pathname).toBe('/next')
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    } finally {
      window.history.replaceState(previousHistoryState, '')
    }
  })

  it('한글 조합 중에는 원문을 유지하고 확정 시 이름을 20자로 제한한다', () => {
    renderForm(
      <CollectionForm collections={[]} onSubmit={vi.fn()} onClose={vi.fn()} />,
    )
    const input = screen.getByLabelText('컬렉션명')
    fireEvent.click(screen.getByRole('radio', { name: '파랑' }))
    fireEvent.compositionStart(input)
    fireEvent.change(input, { target: { value: '가'.repeat(21) } })
    expect(input).toHaveValue('가'.repeat(21))
    expect(screen.getByRole('button', { name: '만들기' })).toBeDisabled()
    fireEvent.compositionEnd(input)
    expect(input).toHaveValue('가'.repeat(20))
    expect(screen.getByText('/20').parentElement).toHaveTextContent('20 /20')
    expect(screen.getByText('글자 수 제한을 초과했어요.')).toBeVisible()
  })
  it('브라우저 뒤로가기도 수정 폐기를 확인하고 저장하지 않고 닫는다', async () => {
    const onClose = vi.fn()
    const onSubmit = vi.fn()
    const router = renderForm(
      <CollectionForm
        collection={existingCollection}
        collections={existingCollections}
        onSubmit={onSubmit}
        onClose={onClose}
      />,
    )
    fireEvent.change(screen.getByLabelText('컬렉션명'), {
      target: { value: '폐기할 수정' },
    })
    await act(async () => {
      await router.navigate(-1)
    })
    const dialog = await screen.findByRole('alertdialog', {
      name: '변경사항이 저장되지 않았어요.',
    })
    expect(
      within(dialog).getByText('저장하지 않고 나가면 변경사항이 사라져요.'),
    ).toBeVisible()
    fireEvent.click(within(dialog).getByRole('button', { name: '뒤로가기' }))
    expect(onClose).toHaveBeenCalledOnce()
    expect(onSubmit).not.toHaveBeenCalled()
    expect(router.state.location.pathname).toBe('/form')
  })
  it('이름만 입력하면 기본 설정과 사용자가 입력한 원문으로 생성 요청을 보낸다', async () => {
    const onSubmit = vi.fn()
    const user = userEvent.setup()
    renderForm(
      <CollectionForm
        collections={existingCollections}
        onSubmit={onSubmit}
        onClose={vi.fn()}
      />,
    )
    expect(screen.getByRole('button', { name: '만들기' })).toBeDisabled()
    await user.type(screen.getByLabelText('컬렉션명'), '  새 여행  ')
    expect(screen.getByRole('button', { name: '만들기' })).toBeEnabled()
    await user.click(screen.getByRole('button', { name: '만들기' }))
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        name: '  새 여행  ',
        color: 'red',
        isPublic: true,
      }),
    )
  })
  it('이름은 20자를 넘는 입력을 차단하고 초과 시도 오류를 표시한다', () => {
    renderForm(
      <CollectionForm collections={[]} onSubmit={vi.fn()} onClose={vi.fn()} />,
    )
    fireEvent.click(screen.getByRole('radio', { name: '빨강' }))
    fireEvent.change(screen.getByLabelText('컬렉션명'), {
      target: { value: '가'.repeat(21) },
    })
    expect(screen.getByLabelText('컬렉션명')).toHaveValue('가'.repeat(20))
    expect(screen.getByText('글자 수 제한을 초과했어요.')).toBeVisible()
    expect(screen.getByText('/20').parentElement).toHaveTextContent('20 /20')
    expect(screen.getByRole('button', { name: '만들기' })).toBeDisabled()
    fireEvent.change(screen.getByLabelText('컬렉션명'), {
      target: { value: '가'.repeat(19) },
    })
    expect(
      screen.queryByText('글자 수 제한을 초과했어요.'),
    ).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: '만들기' })).toBeEnabled()
  })
  it('설명은 한글 조합을 방해하지 않고 확정 시 30자로 제한한다', () => {
    renderForm(
      <CollectionForm collections={[]} onSubmit={vi.fn()} onClose={vi.fn()} />,
    )
    fireEvent.change(screen.getByLabelText('컬렉션명'), {
      target: { value: '새 여행' },
    })
    fireEvent.click(screen.getByRole('radio', { name: '빨강' }))
    const description = screen.getByLabelText('설명')
    fireEvent.compositionStart(description)
    fireEvent.change(description, { target: { value: '가'.repeat(31) } })
    expect(description).toHaveValue('가'.repeat(31))
    expect(screen.getByRole('button', { name: '만들기' })).toBeDisabled()
    fireEvent.compositionEnd(description)
    expect(description).toHaveValue('가'.repeat(30))
    expect(screen.getByText('/30').parentElement).toHaveTextContent('30/30')
    expect(screen.getByText('최대 30자까지 입력할 수 있어요.')).toBeVisible()
    expect(screen.getByRole('button', { name: '만들기' })).toBeDisabled()

    fireEvent.change(description, { target: { value: '가'.repeat(29) } })
    expect(
      screen.queryByText('최대 30자까지 입력할 수 있어요.'),
    ).not.toBeInTheDocument()
    fireEvent.change(description, { target: { value: '가'.repeat(30) } })
    expect(screen.getByText('/30').parentElement).toHaveTextContent('30/30')
    expect(screen.getByRole('button', { name: '만들기' })).toBeEnabled()
  })
  it('중복 이름이면 제출을 막고 설명 길이 초과 오류도 함께 표시한다', () => {
    renderForm(
      <CollectionForm
        collections={existingCollections}
        onSubmit={vi.fn()}
        onClose={vi.fn()}
      />,
    )
    fireEvent.change(screen.getByLabelText('컬렉션명'), {
      target: { value: existingCollection.name },
    })
    expect(screen.getByText('중복된 컬렉션명입니다.')).toBeVisible()
    expect(screen.getByRole('button', { name: '만들기' })).toBeDisabled()
    fireEvent.change(screen.getByLabelText('설명'), {
      target: { value: '가'.repeat(31) },
    })
    expect(screen.getByText('중복된 컬렉션명입니다.')).toBeVisible()
    expect(screen.getByText('최대 30자까지 입력할 수 있어요.')).toBeVisible()
  })
  it('앞뒤 공백만 바꾸면 저장을 비활성화하고 실제 변경 후 되돌리기도 판정한다', () => {
    const collection = {
      ...existingCollection,
      name: ' 여행 ',
      description: ' 설명 ',
    }
    renderForm(
      <CollectionForm
        collections={[collection]}
        collection={collection}
        onSubmit={vi.fn()}
        onClose={vi.fn()}
      />,
    )
    const save = screen.getByRole('button', { name: '저장하기' })
    expect(save).toBeDisabled()
    fireEvent.change(screen.getByLabelText('컬렉션명'), {
      target: { value: '여행' },
    })
    expect(save).toBeDisabled()
    fireEvent.change(screen.getByLabelText('설명'), {
      target: { value: '  설명  ' },
    })
    expect(save).toBeDisabled()
    fireEvent.change(screen.getByLabelText('컬렉션명'), {
      target: { value: '여  행' },
    })
    expect(save).toBeEnabled()
    fireEvent.change(screen.getByLabelText('컬렉션명'), {
      target: { value: ' 여행 ' },
    })
    expect(save).toBeDisabled()
  })
  it('수정은 변경이 있어야 저장되고 취소 시 입력을 유지할 수 있다', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    const onSubmit = vi.fn()
    renderForm(
      <CollectionForm
        collections={existingCollections}
        collection={existingCollection}
        onSubmit={onSubmit}
        onClose={onClose}
      />,
    )
    expect(screen.getByRole('button', { name: '저장하기' })).toBeDisabled()
    await user.clear(screen.getByLabelText('컬렉션명'))
    await user.type(screen.getByLabelText('컬렉션명'), '  수정 이름  ')
    await user.click(screen.getByRole('button', { name: '뒤로가기' }))
    await user.click(screen.getByRole('button', { name: '계속하기' }))
    expect(screen.getByLabelText('컬렉션명')).toHaveValue('  수정 이름  ')
    expect(onClose).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: '저장하기' }))
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ name: '  수정 이름  ' }),
    )
  })
})

it('서버의 기존 긴 설명은 진입 시 자르지 않고 사용자가 줄여야 저장한다', () => {
  renderForm(
    <CollectionForm
      collection={{
        ...existingCollection,
        description: '가'.repeat(40),
      }}
      collections={[]}
      onSubmit={vi.fn()}
      onClose={vi.fn()}
    />,
  )
  const description = screen.getByLabelText('설명')
  expect(description).toHaveValue('가'.repeat(40))
  expect(screen.getByRole('button', { name: '저장하기' })).toBeDisabled()
  fireEvent.change(description, { target: { value: '가'.repeat(30) } })
  expect(description).toHaveValue('가'.repeat(30))
  expect(screen.getByRole('button', { name: '저장하기' })).toBeEnabled()
})
