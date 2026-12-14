export const TOAST_USER_AGENT = 'HASHIToast/1'
export const TOAST_ARTWORK_USER_AGENT = 'HASHIToast/2'
export const TOAST_DARK_WARNING_USER_AGENT = 'HASHIToast/3'
export const TOAST_CHANNEL = 'hashi:toast:v1'

const toastIcons = [
  'link',
  'copy',
  'check',
  'note',
  'map-toast-warning',
  'search-toast-warning',
  'warning-triangle-dark',
] as const
export type ToastIcon = (typeof toastIcons)[number]

type ToastIdentity = { channel: typeof TOAST_CHANNEL; id: string }
export type ToastMessage = ToastIdentity &
  ({ type: 'show'; text: string; icon?: ToastIcon } | { type: 'dismiss' })

export const isToastMessage = (value: unknown): value is ToastMessage => {
  if (
    typeof value !== 'object' ||
    value === null ||
    !('channel' in value) ||
    value.channel !== TOAST_CHANNEL ||
    !('id' in value) ||
    typeof value.id !== 'string' ||
    value.id.length === 0 ||
    value.id.length > 64 ||
    !('type' in value)
  )
    return false

  if (value.type === 'dismiss') return true
  if (
    value.type !== 'show' ||
    !('text' in value) ||
    typeof value.text !== 'string' ||
    value.text.trim().length === 0 ||
    value.text.length > 512
  )
    return false

  const icon = 'icon' in value ? value.icon : undefined
  return icon === undefined || toastIcons.some((allowed) => allowed === icon)
}
