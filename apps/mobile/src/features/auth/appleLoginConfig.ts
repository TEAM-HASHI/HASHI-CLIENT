import { getHttpsUrl } from '../../shared/getHttpsUrl'

export const isAppleLoginEnabled = (
  platform: string,
  enabled: string | undefined,
  apiUrl: string | undefined,
) => {
  if (platform !== 'ios' || enabled !== '1') return false
  const url = getHttpsUrl(apiUrl)
  return url !== null && new URL(url).origin === 'https://dev-api.hashi.kr'
}
