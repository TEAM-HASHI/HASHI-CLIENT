export const getHttpsUrl = (value: string | undefined): string | null => {
  try {
    const url = new URL(value?.trim() ?? '')
    return url.protocol === 'https:' && !url.username && !url.password
      ? url.href
      : null
  } catch {
    return null
  }
}
