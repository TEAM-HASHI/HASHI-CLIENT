import { getHttpsUrl } from '../../shared/getHttpsUrl'

export const isAppleLoginEnabled = (
  platform: string,
  enabled: string | undefined,
  apiUrl: string | undefined,
) => {
  if (platform !== 'ios' || enabled !== '1') return false
  const url = getHttpsUrl(apiUrl)
  if (!url) return false
  const { origin } = new URL(url)
  return (
    origin === 'https://dev-api.hashi.kr' || origin === 'https://api.hashi.kr'
  )
}
