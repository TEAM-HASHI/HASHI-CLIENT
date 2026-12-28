export const CHROME_CHANNEL = 'hashi:chrome:v1'
export const CHROME_USER_AGENT = 'HASHIChrome/1'
export const HOME_HEADER_PASSTHROUGH_USER_AGENT = 'HASHIHomeHeader/1'
export const ATOMIC_TABS_USER_AGENT = 'HASHITabs/1'

export const TAB_IDS = [
  'home',
  'save',
  'map',
  'myReservations',
  'mypage',
] as const
export type TabId = (typeof TAB_IDS)[number]
export const TAB_LABELS = {
  home: '홈',
  save: '저장',
  map: '지도',
  myReservations: '내 예약',
  mypage: '마이',
} as const satisfies Record<TabId, string>
export type ChromeAction = TabId | 'search'
export type ChromeSlot = 'tabs' | 'header'

export type ChromeModel =
  | { kind: 'tabs'; selected: TabId | null }
  | { kind: 'home' }
  | { kind: 'saved' }
  | { kind: 'reservations'; title: string }

type ChromeIdentity = {
  documentId: string
  key: string
  id: number
}

export type ChromeOffer = ChromeIdentity & {
  channel: typeof CHROME_CHANNEL
  type: 'offer'
  model: ChromeModel
  frame: { x: number; y: number; width: number; height: number } | null
}

type ChromeCommand = ChromeIdentity &
  ({ type: 'accepted' } | { type: 'action'; action: ChromeAction })

const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

export const isTabId = (value: unknown): value is TabId =>
  TAB_IDS.some((tab) => tab === value)

const isIdentity = (value: Record<string, unknown>) =>
  typeof value.documentId === 'string' &&
  typeof value.key === 'string' &&
  typeof value.id === 'number' &&
  Number.isSafeInteger(value.id) &&
  value.id > 0

export const isChromeCommand = (value: unknown): value is ChromeCommand =>
  record(value) &&
  isIdentity(value) &&
  (value.type === 'accepted' ||
    (value.type === 'action' &&
      (value.action === 'search' || isTabId(value.action))))

export const isChromeOffer = (value: unknown): value is ChromeOffer => {
  if (
    !record(value) ||
    value.channel !== CHROME_CHANNEL ||
    value.type !== 'offer' ||
    !isIdentity(value) ||
    !record(value.model)
  )
    return false
  const { model, frame } = value
  if (
    model.kind !== 'home' &&
    model.kind !== 'saved' &&
    !(
      model.kind === 'reservations' &&
      typeof model.title === 'string' &&
      model.title.length <= 512
    ) &&
    !(
      model.kind === 'tabs' &&
      (model.selected === null || isTabId(model.selected))
    )
  )
    return false
  return (
    frame === null ||
    (record(frame) &&
      [frame.x, frame.y, frame.width, frame.height].every(
        (part) =>
          typeof part === 'number' &&
          Number.isFinite(part) &&
          Math.abs(part) <= 8192,
      ) &&
      Number(frame.width) > 0 &&
      Number(frame.height) > 0)
  )
}
