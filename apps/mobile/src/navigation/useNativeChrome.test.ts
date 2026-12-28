import { expect, it } from 'vitest'
import { NATIVE_NAVIGATION_CHANNEL } from '@hashi/mobile-webview-protocol'
import {
  CHROME_CHANNEL,
  type ChromeOffer,
} from '@hashi/mobile-webview-protocol/chrome'
import { createChromeDocumentGate, updateChromeSlots } from './useNativeChrome'

const route = { documentId: 'document', key: 'home' }
const offer: ChromeOffer = {
  ...route,
  channel: CHROME_CHANNEL,
  type: 'offer',
  id: 1,
  model: { kind: 'tabs', selected: 'home' },
  frame: { x: 0, y: 700, width: 393, height: 73 },
}

it('rejects late chrome from a reloading document but accepts its replacement', () => {
  const gate = createChromeDocumentGate()
  expect(gate.accepts(route)).toBe(true)
  // Android can clear navigation state when the old document unloads first.
  gate.reset(undefined)
  expect(gate.accepts(route)).toBe(false)
  gate.reset(undefined)
  expect(gate.accepts(route)).toBe(false)
  expect(gate.accepts({ ...route, documentId: 'replacement' })).toBe(true)
})

it('drops chrome on navigation and ignores offers from a previous route or document', () => {
  const slots = updateChromeSlots({}, route, offer)
  expect(slots.tabs).toBe(offer)
  const detail = { ...route, key: 'detail' }
  const cleared = updateChromeSlots(slots, detail, {
    ...detail,
    channel: NATIVE_NAVIGATION_CHANNEL,
    type: 'navigation-state',
  })
  expect(cleared.tabs).toBeUndefined()
  expect(updateChromeSlots(cleared, detail, offer)).toBe(cleared)
  expect(
    updateChromeSlots(cleared, { ...route, documentId: 'replacement' }, offer),
  ).toBe(cleared)
})

it('keeps the modal fallback when an older offer arrives late', () => {
  const hidden = { ...offer, id: 2, frame: null }
  const slots = updateChromeSlots({ tabs: offer }, route, hidden)
  expect(slots.tabs).toBe(hidden)
  expect(updateChromeSlots(slots, route, offer)).toBe(slots)
})

it('uses the destination tabs in the same update as the route change', () => {
  const saved = { ...route, key: 'saved' }
  const savedTabs: ChromeOffer = {
    ...offer,
    ...saved,
    id: 2,
    model: { kind: 'tabs', selected: 'save' },
  }
  const arrive = (tabs?: ChromeOffer) =>
    updateChromeSlots({ tabs: offer }, saved, {
      ...saved,
      channel: NATIVE_NAVIGATION_CHANNEL,
      type: 'navigation-state',
      tabs,
    })

  expect(arrive(savedTabs).tabs).toBe(savedTabs)
  expect(arrive(offer).tabs).toBeUndefined()
})
