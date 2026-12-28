import { isChromeOffer, type ChromeOffer } from './chrome'

export const NATIVE_NAVIGATION_CHANNEL = 'hashi:navigation:v2'
export const ANDROID_NATIVE_INSETS_USER_AGENT = 'HASHIAndroidInsets/1'

export type NativeBackCommand = {
  type: 'back'
  id: number
  expiresAt: number
  previewKey?: string
  documentId?: string
  sourceKey?: string
}

export type PreviewCaptureAnswer = {
  type: 'preview-ready' | 'preview-skipped'
  id: string
}

export type NativeNavigationCommand = NativeBackCommand | PreviewCaptureAnswer

type RouteIdentity = { documentId: string; key: string }
type RouteAck = RouteIdentity & { backId?: number }

export type WebNavigationMessage =
  | ({
      type: 'navigation-state'
      previewVersion?: number
      tabs?: ChromeOffer
    } & RouteAck)
  | ({
      type: 'preview-route'
      historyAction: 'POP' | 'PUSH' | 'REPLACE'
      previewId: string | null
      barTop?: number
    } & RouteAck)
  | ({ type: 'preview-painted'; barTop?: number } & RouteIdentity)
  | ({ type: 'preview-capture'; id: string; expiresAt: number } & RouteIdentity)
  | { type: 'preview-clear'; documentId: string }
  | { type: 'navigation-unloading'; documentId: string }
  | {
      type?: undefined
      id: number
      status: 'handled' | 'root'
      documentId?: string
      sourceKey?: string
      navigating?: boolean
    }

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null
const isString = (value: unknown): value is string => typeof value === 'string'
const isId = (value: unknown) =>
  typeof value === 'number' && Number.isSafeInteger(value) && value > 0
const isTime = (value: unknown) =>
  typeof value === 'number' && Number.isFinite(value)
const hasValidOptionalId = (value: unknown) =>
  value === undefined || isId(value)
const hasValidOptionalBar = (value: unknown) =>
  value === undefined || (typeof value === 'number' && value >= 0 && value <= 1)
const hasValidSource = (documentId: unknown, sourceKey: unknown) =>
  (documentId === undefined && sourceKey === undefined) ||
  (isString(documentId) && isString(sourceKey))

export const isNativeBackCommand = (
  value: unknown,
): value is NativeBackCommand =>
  isRecord(value) &&
  value.type === 'back' &&
  isId(value.id) &&
  isTime(value.expiresAt) &&
  hasValidSource(value.documentId, value.sourceKey) &&
  (value.previewKey === undefined || isString(value.previewKey))

export const isPreviewCaptureAnswer = (
  value: unknown,
): value is PreviewCaptureAnswer =>
  isRecord(value) &&
  (value.type === 'preview-ready' || value.type === 'preview-skipped') &&
  isString(value.id)

export const isWebNavigationMessage = (
  value: unknown,
): value is WebNavigationMessage => {
  if (!isRecord(value) || value.channel !== NATIVE_NAVIGATION_CHANNEL)
    return false

  switch (value.type) {
    case 'navigation-state':
      return (
        isString(value.documentId) &&
        isString(value.key) &&
        hasValidOptionalId(value.backId) &&
        hasValidOptionalId(value.previewVersion) &&
        (value.tabs === undefined ||
          (isChromeOffer(value.tabs) && value.tabs.model.kind === 'tabs'))
      )
    case 'preview-route':
      return (
        isString(value.documentId) &&
        isString(value.key) &&
        (value.historyAction === 'POP' ||
          value.historyAction === 'PUSH' ||
          value.historyAction === 'REPLACE') &&
        (value.previewId === null || isString(value.previewId)) &&
        hasValidOptionalId(value.backId) &&
        hasValidOptionalBar(value.barTop)
      )
    case 'preview-painted':
      return (
        isString(value.documentId) &&
        isString(value.key) &&
        hasValidOptionalBar(value.barTop)
      )
    case 'preview-capture':
      return (
        isString(value.documentId) &&
        isString(value.key) &&
        isString(value.id) &&
        isTime(value.expiresAt)
      )
    case 'preview-clear':
    case 'navigation-unloading':
      return isString(value.documentId)
    case undefined:
      return (
        isId(value.id) &&
        (value.status === 'root' || value.status === 'handled') &&
        hasValidSource(value.documentId, value.sourceKey) &&
        (value.navigating === undefined ||
          typeof value.navigating === 'boolean')
      )
    default:
      return false
  }
}

export const encodeWebNavigationMessage = (message: WebNavigationMessage) =>
  JSON.stringify({ ...message, channel: NATIVE_NAVIGATION_CHANNEL })
