export const getNavigationTarget = (
  value: string,
  origin: string,
): 'internal' | 'external' | 'blocked' => {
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
