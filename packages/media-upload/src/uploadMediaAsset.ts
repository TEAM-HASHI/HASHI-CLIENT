export type MediaPurpose =
  | 'PROFILE'
  | 'REVIEW'
  | 'RESTAURANT'
  | 'RESTAURANT_MENU'
  | 'MAGAZINE_BANNER'
  | 'MAGAZINE_THUMBNAIL'
  | 'MAGAZINE_CARD_NEWS'
  | 'NOTICE'

interface Upload {
  assetId: string
  uploadUrl: string
  uploadMethod: string
  requiredHeaders: Record<string, string>
  expectedContentLength: number
}

interface Statuses {
  assets: {
    assetId: string
    status: 'PENDING_UPLOAD' | 'PROCESSING' | 'READY' | 'FAILED' | 'EXPIRED'
  }[]
}

type MediaRequest = <T>(
  path: string,
  options: {
    method?: 'post'
    credentials: 'include'
    signal: AbortSignal
    json?: unknown
    searchParams?: { assetIds: string }
  },
) => Promise<T | null>

const ASSETS = 'api/v1/media/assets'
const POLL_LIMIT = 30
const UPLOAD_TIMEOUT_MS = 60_000

const waitForProcessing = (signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    signal.throwIfAborted()
    const onAbort = () => {
      clearTimeout(timer)
      reject(signal.reason)
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort)
      resolve()
    }, 1000)
    signal.addEventListener('abort', onAbort, { once: true })
  })

const uploadOriginal = async (
  file: File,
  upload: Upload,
  signal: AbortSignal,
) => {
  const { uploadMethod, uploadUrl, requiredHeaders, expectedContentLength } =
    upload
  if (
    !upload.assetId ||
    !uploadUrl ||
    !uploadMethod ||
    !requiredHeaders ||
    expectedContentLength !== file.size
  ) {
    throw new Error('이미지 업로드 정보를 확인할 수 없습니다.')
  }
  const headers = Object.fromEntries(
    Object.entries(requiredHeaders).filter(
      ([name]) => !/^(content-length|authorization|cookie)$/i.test(name),
    ),
  )
  const response = await fetch(uploadUrl, {
    method: uploadMethod,
    headers,
    body: file,
    signal,
    credentials: 'omit',
    redirect: 'error',
  })
  if (!response.ok) throw new Error('이미지 업로드에 실패했습니다.')
  await response.arrayBuffer()
}

export const createMediaUploader =
  (request: MediaRequest) =>
  async (
    file: File,
    purpose: MediaPurpose,
    cancellation: AbortSignal,
  ): Promise<string> => {
    cancellation.throwIfAborted()
    const controller = new AbortController()
    const { signal } = controller
    const cancel = () => controller.abort(cancellation.reason)
    cancellation.addEventListener('abort', cancel, { once: true })
    const timer = setTimeout(() => {
      controller.abort(
        new DOMException(
          '이미지 업로드 시간이 초과되었습니다.',
          'TimeoutError',
        ),
      )
    }, UPLOAD_TIMEOUT_MS)
    const options = { credentials: 'include', signal } as const
    try {
      const result = await request<{ uploads: Upload[] }>(ASSETS, {
        ...options,
        method: 'post',
        json: {
          purpose,
          files: [{ contentType: file.type, fileSize: file.size }],
        },
      })
      signal.throwIfAborted()
      const upload = result?.uploads?.[0]
      if (!upload || result?.uploads.length !== 1)
        throw new Error('이미지 업로드 정보를 확인할 수 없습니다.')
      await uploadOriginal(file, upload, signal)
      signal.throwIfAborted()

      const { assetId } = upload
      let statuses = await request<Statuses>(ASSETS + '/complete', {
        ...options,
        method: 'post',
        json: { assetIds: [assetId] },
      })
      for (let poll = 0; ; poll++) {
        signal.throwIfAborted()
        const status = statuses?.assets?.find(
          (asset) => asset.assetId === assetId,
        )?.status
        if (status === 'READY') return assetId
        if (status !== 'PROCESSING')
          throw new Error('이미지 처리에 실패했습니다. 다시 업로드해주세요.')
        if (poll === POLL_LIMIT)
          throw new DOMException(
            '이미지 처리 시간이 초과되었습니다.',
            'TimeoutError',
          )
        await waitForProcessing(signal)
        statuses = await request<Statuses>(ASSETS, {
          ...options,
          searchParams: { assetIds: assetId },
        })
      }
    } finally {
      clearTimeout(timer)
      cancellation.removeEventListener('abort', cancel)
    }
  }
