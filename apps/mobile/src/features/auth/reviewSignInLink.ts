const reviewSignInUrl = 'https://www.hashi.kr/app-review/sign-in'

type IncomingLinks = {
  getInitialURL(): Promise<string | null | undefined>
  addEventListener(
    type: 'url',
    listener: (event: { url: string }) => void,
  ): { remove(): void }
}

export const listenForReviewSignInLink = (
  links: IncomingLinks,
  open: () => void,
) => {
  let active = true
  let openedFromEvent = false

  const subscription = links.addEventListener('url', ({ url }) => {
    if (!active || url !== reviewSignInUrl) return
    openedFromEvent = true
    open()
  })

  void links.getInitialURL().then(
    (url) => {
      if (active && !openedFromEvent && url === reviewSignInUrl) open()
    },
    () => {},
  )

  return () => {
    active = false
    subscription.remove()
  }
}
