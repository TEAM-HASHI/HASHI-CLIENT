import { captureRef } from 'react-native-view-shot'
import { expect, it, vi } from 'vitest'

import { useBackPreview } from './useBackPreview'

vi.mock('react', () => ({
  useRef: (current: unknown) => ({ current }),
  useCallback: (callback: unknown) => callback,
  useState: (initial: unknown) => [
    typeof initial === 'function' ? initial() : initial,
    vi.fn(),
  ],
}))
vi.mock('react-native', () => ({
  Platform: { OS: 'ios' },
  PixelRatio: { get: () => 3 },
  Animated: {
    Value: class {
      setValue = vi.fn()
      stopAnimation = vi.fn()
    },
  },
}))
vi.mock('react-native-view-shot', () => ({ captureRef: vi.fn() }))

it('drops retained previews and rejects a capture that finishes after the session clears', async () => {
  const preview = useBackPreview()
  preview.surface.current = {} as NonNullable<typeof preview.surface.current>
  const send = vi.fn()
  const capture = vi.mocked(captureRef)

  preview.onRoute('private', null, false)
  capture.mockResolvedValueOnce('private-preview')
  await preview.take('private', 'old-id', Date.now() + 1_000, send, 400, 800)
  preview.onRoute('details', 'old-id', false)
  expect(preview.getDestination('details')?.key).toBe('private')

  const deferred = Promise.withResolvers<string>()
  capture.mockReturnValueOnce(deferred.promise)
  const next = preview.take(
    'details',
    'pending-id',
    Date.now() + 1_000,
    send,
    400,
    800,
  )
  preview.clearHistory()
  deferred.resolve('late-private-preview')
  await next

  expect(preview.getDestination('details')).toBeUndefined()
  preview.onRoute('later', 'old-id', false)
  expect(preview.getDestination('later')).toBeUndefined()
  expect(send).toHaveBeenCalledExactlyOnceWith({
    type: 'preview-ready',
    id: 'old-id',
  })
})

it('releases web navigation immediately if the native snapshot cannot be created', async () => {
  const preview = useBackPreview()
  preview.surface.current = {} as NonNullable<typeof preview.surface.current>
  preview.onRoute('source', null, false)
  vi.mocked(captureRef).mockRejectedValueOnce(new Error('capture failed'))
  const send = vi.fn()

  await preview.take('source', 'failed', Date.now() + 1_000, send, 400, 800)

  expect(send).toHaveBeenCalledExactlyOnceWith({
    type: 'preview-skipped',
    id: 'failed',
  })
})

it('discards and restores a previous image when an overlay toggles without a new history entry', async () => {
  const preview = useBackPreview()
  preview.surface.current = {} as NonNullable<typeof preview.surface.current>
  preview.onRoute('list', null, false)
  vi.mocked(captureRef).mockResolvedValueOnce('list-preview')
  await preview.take('list', 'list-id', Date.now() + 1_000, vi.fn(), 400, 800, [
    'tabs',
  ])
  preview.onRoute('detail', 'list-id', false)

  preview.onRoute('detail', null, false)
  expect(preview.getDestination('detail')).toBeUndefined()

  preview.onRoute('detail', 'list-id', false)
  expect(preview.getDestination('detail')).toMatchObject({
    key: 'list',
    chrome: ['tabs'],
  })
})
