// Expiry is a scheduling hint only. The API still validates every bearer.
export const accessTokenExpiry = (token: string): number => {
  const parts = token.split('.')
  if (parts.length !== 3) return Number.POSITIVE_INFINITY
  try {
    const payload = parts[1]
      .replaceAll('-', '+')
      .replaceAll('_', '/')
      .replace(/=+$/, '')
    const alphabet =
      'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
    let value = 0
    let bits = 0
    let decoded = ''
    // Decode without browser globals (atob is not guaranteed in native runtimes).
    for (const char of payload) {
      const digit = alphabet.indexOf(char)
      if (digit < 0) return 0
      value = (value << 6) | digit
      bits += 6
      if (bits >= 8) {
        bits -= 8
        decoded += String.fromCharCode((value >> bits) & 255)
      }
    }
    const claims: unknown = JSON.parse(decoded)
    return typeof claims === 'object' &&
      claims !== null &&
      'exp' in claims &&
      typeof claims.exp === 'number' &&
      Number.isFinite(claims.exp)
      ? claims.exp * 1000
      : 0
  } catch {
    return 0
  }
}
