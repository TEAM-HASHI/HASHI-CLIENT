import {
  act,
  renderHook,
  waitFor,
  screen,
  render,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { registrationStore } from '@/shared/hooks/registrationStore'
import { setAdminSession, clearAdminSession } from '@/shared/auth/adminSession'
import { useRegistrationDraft } from '@/shared/hooks/useRegistrationDraft'

vi.mock('@/shared/hooks/registrationStore', () => ({
  registrationStore: { read: vi.fn(), write: vi.fn(), remove: vi.fn() },
}))
const login = (loginId: string) =>
  setAdminSession({ loginId, issuedAt: 'test', accessToken: 'test' })
const options = {
  create: true,
  kind: 'magazine' as const,
  form: { title: '첫 글' },
  title: '첫 글',
  changed: true,
  pending: false,
  uploading: false,
  restore: vi.fn(),
  close: vi.fn(),
}
function Editor() {
  return useRegistrationDraft(options).controls
}
beforeEach(() => {
  login('one')
  vi.mocked(registrationStore.read).mockResolvedValue(undefined)
  vi.mocked(registrationStore.write).mockResolvedValue('saved')
  vi.mocked(registrationStore.remove).mockResolvedValue(undefined)
})
afterEach(() => {
  clearAdminSession()
  vi.resetAllMocks()
})
it('separates drafts by admin and registration type and clears on success', async () => {
  const first = renderHook(() => useRegistrationDraft(options))
  await waitFor(() => expect(first.result.current.blocked).toBe(false))
  act(() => window.dispatchEvent(new Event('pagehide')))
  await waitFor(() =>
    expect(registrationStore.write).toHaveBeenCalledWith(
      'v1:magazine:one',
      expect.objectContaining({ form: options.form }),
    ),
  )
  act(() => first.result.current.success())
  first.unmount()
  expect(registrationStore.remove).toHaveBeenCalledWith('v1:magazine:one')
  expect(registrationStore.write).toHaveBeenCalledTimes(1)
  login('two')
  const second = renderHook(() =>
    useRegistrationDraft({ ...options, kind: 'restaurant', changed: false }),
  )
  await waitFor(() => expect(second.result.current.blocked).toBe(false))
  expect(registrationStore.read).toHaveBeenLastCalledWith('v1:restaurant:two')
})
it('does not overwrite a saved draft before the user chooses to resume', async () => {
  const data = {
    form: { title: '저장된 글' },
    title: '저장된 글',
    savedAt: 123,
    step: 0,
    hadLocation: false,
  }
  vi.mocked(registrationStore.read).mockResolvedValueOnce(data)
  render(<Editor />)
  await userEvent.click(await screen.findByText('이어서 작성'))
  expect(options.restore).toHaveBeenCalledWith(data)
  expect(registrationStore.write).not.toHaveBeenCalled()
})
it('keeps the editor open when saving fails', async () => {
  vi.mocked(registrationStore.write).mockRejectedValue(new Error('quota'))
  const editor = renderHook(() => useRegistrationDraft(options))
  await waitFor(() => expect(editor.result.current.blocked).toBe(false))
  act(() => editor.result.current.requestClose())
  render(editor.result.current.controls)
  await userEvent.click(screen.getByText('임시저장 후 나가기'))
  await waitFor(() => expect(registrationStore.write).toHaveBeenCalled())
  expect(options.close).not.toHaveBeenCalled()
})
