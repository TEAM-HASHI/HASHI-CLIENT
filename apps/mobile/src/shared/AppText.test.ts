import { beforeEach, expect, it, vi } from 'vitest'
import { AppText } from './AppText'

const device = vi.hoisted(() => ({
  os: 'android',
  fontScale: 1,
}))

vi.mock('react-native', () => ({
  Platform: {
    get OS() {
      return device.os
    },
  },
  Text: 'Text',
  useWindowDimensions: () => ({ fontScale: device.fontScale }),
}))

beforeEach(() => {
  device.os = 'ios'
  device.fontScale = 1
})

it('keeps the iOS baseline and the embedded heading font below default scale', () => {
  device.fontScale = 0.9

  const { props } = AppText({ variant: 'header1', children: 'HASHI' })

  expect(Object.assign({}, ...props.style)).toMatchObject({
    fontFamily: 'Pretendard Variable',
    fontWeight: '600',
  })
  expect(props.allowFontScaling).toBe(false)
})

it('still allows larger iOS accessibility text', () => {
  device.fontScale = 1.5

  expect(
    AppText({ variant: 'header1', children: 'HASHI' }).props.allowFontScaling,
  ).toBe(true)
})

it.each([
  ['header1', '600'],
  ['longBody1', '400'],
] as const)(
  'uses the embedded Android font at %s without disabling scaling',
  (variant, weight) => {
    device.os = 'android'
    device.fontScale = 0.9

    const { props } = AppText({ variant, children: 'HASHI' })

    expect(Object.assign({}, ...props.style)).toMatchObject({
      fontFamily: 'Pretendard Variable',
      fontWeight: weight,
    })
    expect(props.allowFontScaling).toBe(true)
  },
)

it('selects the regular weight from the same embedded iOS family', () => {
  const { props } = AppText({ variant: 'longBody1', children: 'HASHI' })

  expect(Object.assign({}, ...props.style)).toMatchObject({
    fontFamily: 'Pretendard Variable',
    fontWeight: '400',
  })
})
