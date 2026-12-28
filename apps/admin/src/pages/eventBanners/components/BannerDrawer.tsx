import { Button } from '@hashi/hds-ui'
import { useEffect, useRef, useState } from 'react'
import type { EventBanner } from '@/pages/eventBanners/api/eventBanners'
import {
  useChangeEventBanner,
  useEventBanner,
} from '@/pages/eventBanners/useEventBanners'
import { uploadNoticeImage } from '@/shared/api/noticeImageApi'
import { Drawer } from '@/shared/components/Drawer'

const isValidLink = (value: string) => {
  if (!value) return true
  if (
    value.length > 2000 ||
    /[^!-~]/.test(value) ||
    !/^https?:\/\/[^/]/i.test(value)
  )
    return false
  try {
    return Boolean(new URL(value).hostname) && !value.includes('\\')
  } catch {
    return false
  }
}

export const EditBannerDrawer = ({
  id,
  onClose,
}: {
  id: number
  onClose: () => void
}) => {
  const query = useEventBanner(id)
  const [initialBanner, setInitialBanner] = useState<EventBanner>()
  if (initialBanner)
    return <BannerDrawer item={initialBanner} onClose={onClose} />
  if (query.isSuccess && query.isFetchedAfterMount) setInitialBanner(query.data)

  return (
    <Drawer open title="이벤트 배너 수정" onClose={onClose}>
      {query.isError ? (
        <div className="space-y-3">
          <p role="alert">{query.error.message}</p>
          <Button size="sm" onClick={() => void query.refetch()}>
            다시 조회
          </Button>
        </div>
      ) : (
        <p role="status">배너 상세를 불러오는 중입니다.</p>
      )}
    </Drawer>
  )
}

export const BannerDrawer = ({
  item,
  onClose,
}: {
  item: EventBanner | null
  onClose: () => void
}) => {
  const save = useChangeEventBanner()
  const [link, setLink] = useState(item?.linkUrl ?? '')
  const [preview, setPreview] = useState<string>()
  const [assetId, setAssetId] = useState(item?.imageAssetId)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const controller = useRef<AbortController | null>(null)
  useEffect(() => () => controller.current?.abort(), [])
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview)
    },
    [preview],
  )
  const upload = async (file: File) => {
    const abort = new AbortController()
    controller.current = abort
    setError('')
    setUploading(true)
    try {
      const id = await uploadNoticeImage(file, abort.signal)
      if (!abort.signal.aborted) {
        setPreview(URL.createObjectURL(file))
        setAssetId(id)
      }
    } catch (e) {
      if (!abort.signal.aborted)
        setError(
          e instanceof Error ? e.message : '이미지를 업로드하지 못했어요.',
        )
    } finally {
      if (!abort.signal.aborted) setUploading(false)
    }
  }
  const linkUrl = link.trim()
  const valid = isValidLink(linkUrl)
  const image = preview ?? item?.imageUrl
  const close = () => {
    if (!save.isPending) onClose()
  }
  return (
    <Drawer
      open
      title={item ? '이벤트 배너 수정' : '이벤트 배너 등록'}
      description={
        item
          ? '노출 중인 배너는 저장하면 바로 변경됩니다.'
          : '등록 후 목록에서 노출을 시작할 수 있습니다.'
      }
      onClose={close}
      footer={
        <>
          <Button variant="neutral" disabled={save.isPending} onClick={close}>
            취소
          </Button>
          <Button
            loading={save.isPending}
            disabled={!assetId || uploading || !valid || save.isPending}
            onClick={() => {
              if (assetId && valid && !save.isPending)
                save.mutate(
                  {
                    kind: 'save',
                    id: item?.bannerId,
                    imageAssetId: assetId,
                    linkUrl: linkUrl || null,
                  },
                  { onSuccess: onClose },
                )
            }}
          >
            저장
          </Button>
        </>
      }
    >
      <div className="space-y-6 text-sm">
        <div className="space-y-3">
          <p className="font-bold">배너 이미지</p>
          {image && (
            <img
              src={image}
              alt="배너 미리보기"
              className="max-h-52 w-full rounded-lg object-contain"
            />
          )}
          <label className="border-cool-gray-200 hover:bg-cool-gray-50 focus-within:ring-primary-200 flex cursor-pointer justify-center rounded-lg border border-dashed p-5 font-semibold focus-within:ring-2">
            {uploading
              ? '이미지 처리 중…'
              : image
                ? '이미지 교체'
                : '이미지 선택'}
            <input
              className="sr-only"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              aria-label="배너 이미지 선택"
              disabled={uploading || save.isPending}
              onChange={(event) => {
                const file = event.currentTarget.files?.[0]
                event.currentTarget.value = ''
                if (file) void upload(file)
              }}
            />
          </label>
          <p className="text-cool-gray-500 text-xs">
            JPG, PNG, WebP · 최대 10MB · 원본 비율 유지
          </p>
          {error && (
            <p role="alert" className="text-red-600">
              {error}
            </p>
          )}
        </div>
        <label className="block font-bold">
          이동 주소 (선택)
          <input
            type="url"
            className="border-cool-gray-200 mt-2 block w-full rounded-lg border p-3 font-normal"
            value={link}
            disabled={save.isPending}
            aria-invalid={!valid}
            placeholder="https://"
            onChange={(event) => setLink(event.currentTarget.value)}
          />
        </label>
        {!valid ? (
          <p role="alert" className="text-red-600">
            공백 없이 http 또는 https로 시작하는 영문 URL을 2,000자 이내로
            입력하세요.
          </p>
        ) : (
          <p className="text-cool-gray-500 text-xs">
            주소를 비워 두면 배너를 눌러도 이동하지 않습니다.
          </p>
        )}
        {save.error && (
          <p role="alert" className="text-red-600">
            {save.error.message}
          </p>
        )}
      </div>
    </Drawer>
  )
}
