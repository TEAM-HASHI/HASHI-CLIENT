const HASHI_CHANNEL_ID = '_xlgHwX'
const HASHI_CHANNEL_URL = `https://pf.kakao.com/${HASHI_CHANNEL_ID}`
const LEGACY_HASHI_CHANNEL_URL = `http://pf.kakao.com/${HASHI_CHANNEL_ID}`
const HASHI_CHANNEL_CHAT_URL = `kakaoplus://plusfriend/chat/${HASHI_CHANNEL_ID}`

const isHashiChannelLink = (url: string) =>
  url === HASHI_CHANNEL_URL || url === LEGACY_HASHI_CHANNEL_URL

export const getWebUrl = (value: string | undefined): string | null => {
  try {
    const url = new URL(value?.trim() ?? '')
    return url.protocol === 'https:' && !url.username && !url.password
      ? url.href
      : null
  } catch {
    return null
  }
}

export const getNavigationTarget = (
  value: string,
  origin: string,
): 'internal' | 'external' | 'blocked' => {
  if (isHashiChannelLink(value)) return 'external'

  try {
    const url = new URL(value)
    if (url.username || url.password) return 'blocked'
    if (url.protocol === 'https:') {
      return url.origin === origin ? 'internal' : 'external'
    }
    return ['tel:', 'mailto:'].includes(url.protocol) ? 'external' : 'blocked'
  } catch {
    return 'blocked'
  }
}

export const openWebViewLink = async (
  url: string,
  origin: string,
  openUrl: (url: string) => Promise<unknown>,
) => {
  if (isHashiChannelLink(url)) {
    try {
      // Launch directly so the OS can report when no app handles the scheme.
      await openUrl(HASHI_CHANNEL_CHAT_URL)
    } catch {
      await openUrl(HASHI_CHANNEL_URL)
    }
  } else if (getNavigationTarget(url, origin) !== 'blocked') {
    await openUrl(url)
  }
}
