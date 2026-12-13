import { expect, it, vi } from 'vitest'
import { createInstallationIdStore } from './installationId'

const id = '0e2bea9b-9727-48b7-9a5e-acbd890d85e9'
const deps = () => ({
  read: vi.fn(async (): Promise<string | null> => null),
  write: vi.fn<(value: string) => Promise<void>>(async () => undefined),
  randomUUID: vi.fn(() => id),
  installationTime: vi.fn(async () => 100),
})

it('shares first initialization and persists one UUID for the installation', async () => {
  const dependencies = deps()
  const store = createInstallationIdStore(dependencies)
  expect(await Promise.all([store.get(), store.get()])).toEqual([id, id])
  expect(dependencies.write).toHaveBeenCalledExactlyOnceWith(
    JSON.stringify({ id, installedAt: 100 }),
  )
  expect(dependencies.randomUUID).toHaveBeenCalledOnce()
})

it('restores its UUID after restart, but replaces an iOS keychain value from an older installation', async () => {
  const dependencies = deps()
  dependencies.read.mockResolvedValue(JSON.stringify({ id, installedAt: 100 }))
  expect(await createInstallationIdStore(dependencies).get()).toBe(id)
  expect(dependencies.randomUUID).not.toHaveBeenCalled()
  dependencies.installationTime.mockResolvedValue(200)
  await createInstallationIdStore(dependencies).get()
  expect(dependencies.randomUUID).toHaveBeenCalledOnce()
})

it.each([
  'broken',
  JSON.stringify({
    id: '00000000-0000-0000-0000-000000000000',
    installedAt: 100,
  }),
])('replaces an invalid saved identifier: %s', async (value) => {
  const dependencies = deps()
  dependencies.read.mockResolvedValue(value)
  expect(await createInstallationIdStore(dependencies).get()).toBe(id)
  expect(dependencies.write).toHaveBeenCalledOnce()
})

it('does not return an unpersisted identifier and retries storage failures', async () => {
  const dependencies = deps()
  dependencies.write.mockRejectedValueOnce(new Error('locked'))
  const store = createInstallationIdStore(dependencies)
  await expect(store.get()).rejects.toThrow('locked')
  expect(await store.get()).toBe(id)
  expect(dependencies.write).toHaveBeenCalledTimes(2)
})
