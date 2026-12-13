import {
  useCallback,
  useLayoutEffect,
  useEffectEvent,
  useRef,
  useState,
} from 'react'
import type { ChangeEvent, ComponentProps } from 'react'
import type { UploadedImage, UploadUsage } from '@/shared/api/uploadApi'
import {
  useAdminImageUpload,
  maxImageSizeMB,
  type AdminImageUploadStatus,
} from '@/shared/hooks/useAdminImageUpload'

export interface ImagePreviewFrame {
  label: string
  aspectRatio: string
}

interface SavedImage {
  id: number
  fileName: string
  fileUrl?: string
}

const Preview = ({
  image,
  alt,
  ...props
}: ComponentProps<'img'> & { image: { file: File } | SavedImage }) => {
  const file = 'file' in image ? image.file : undefined
  const attach = useCallback(
    (element: HTMLImageElement | null) => {
      if (!file || !element || !URL.createObjectURL) return
      const url = URL.createObjectURL(file)
      element.src = url
      return () => URL.revokeObjectURL(url)
    },
    [file],
  )
  if ('file' in image) return <img {...props} ref={attach} alt={alt} />
  if (image.fileUrl) return <img {...props} src={image.fileUrl} alt={alt} />
  return <span>미리보기 없음</span>
}

interface AdminImageUploaderProps<TImage extends SavedImage | UploadedImage> {
  label: string
  usage: UploadUsage
  value: TImage[]
  /** 앱에서 실제로 잘려 보이는 비율. 첫 번째는 크게, 나머지는 작은 썸네일로 보여준다. */
  previewFrames: readonly [ImagePreviewFrame, ...ImagePreviewFrame[]]
  multiple?: boolean
  maxFiles?: number
  representativeLabel?: boolean
  onChange: (value: (UploadedImage | TImage)[]) => void
  onStatusChange?: (status: AdminImageUploadStatus) => void
}

export const AdminImageUploader = <TImage extends SavedImage | UploadedImage>({
  label,
  usage,
  value,
  previewFrames,
  multiple = false,
  maxFiles = Infinity,
  representativeLabel = false,
  onChange,
  onStatusChange,
}: AdminImageUploaderProps<TImage>) => {
  const [primaryFrame, ...secondaryFrames] = previewFrames
  const valueRef = useRef<(TImage | UploadedImage)[]>(value)
  const uploadOrders = useRef(new Map<string, number>())
  const [limitError, setLimitError] = useState('')

  useLayoutEffect(() => {
    valueRef.current = value
  }, [value])

  const handleUploaded = useCallback(
    (uploaded: UploadedImage, order: number) => {
      const nextValue = multiple ? [...valueRef.current] : []
      const index = nextValue.findIndex(
        (image) =>
          'assetId' in image &&
          (uploadOrders.current.get(image.assetId) ?? -Infinity) > order,
      )
      nextValue.splice(index < 0 ? nextValue.length : index, 0, uploaded)
      uploadOrders.current.set(uploaded.assetId, order)
      valueRef.current = nextValue
      onChange(nextValue)
    },
    [multiple, onChange],
  )
  const { items, status, addFiles, retry, remove } = useAdminImageUpload({
    usage,
    onUploaded: handleUploaded,
  })

  const reportStatus = useEffectEvent((next: AdminImageUploadStatus) =>
    onStatusChange?.(next),
  )
  useLayoutEffect(() => {
    reportStatus(status)
  }, [status])
  useLayoutEffect(
    () => () => reportStatus({ pendingCount: 0, failedCount: 0 }),
    [],
  )

  const handleFiles = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? [])
    event.target.value = ''
    setLimitError('')
    const selected = multiple ? files : files.slice(0, 1)
    if (
      multiple &&
      valueRef.current.length + items.length + selected.length > maxFiles
    ) {
      setLimitError(`이미지는 최대 ${maxFiles}장까지 선택할 수 있습니다.`)
      return
    }
    if (!selected.length) return
    if (!multiple) items.forEach(({ id }) => remove(id))
    void addFiles(selected)
  }

  const move = (index: number, offset: -1 | 1) => {
    const targetIndex = index + offset
    if (targetIndex < 0 || targetIndex >= value.length) return
    const nextValue = [...value]
    const [image] = nextValue.splice(index, 1)
    if (!image) return
    nextValue.splice(targetIndex, 0, image)
    onChange(nextValue)
  }

  return (
    <section className="space-y-3">
      <div>
        <label className="border-primary-200 text-primary-200 hover:bg-primary-100/50 inline-flex h-10 cursor-pointer items-center rounded-md border px-4 text-sm font-bold">
          {label}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple={multiple}
            className="sr-only"
            aria-label={label}
            onChange={handleFiles}
          />
        </label>
        <p className="text-cool-gray-500 mt-1 text-xs">
          JPEG, PNG, WebP · 파일당 최대 {maxImageSizeMB(usage)}MB
        </p>
      </div>

      {limitError ? (
        <p role="alert" className="text-sm text-red-600">
          {limitError}
        </p>
      ) : null}

      {value.length > 0 ? (
        <ul className="grid gap-3 sm:grid-cols-2">
          {value.map((image, index) => {
            const fileName = 'file' in image ? image.file.name : image.fileName
            return (
              <li
                key={'assetId' in image ? image.assetId : image.id}
                className="border-cool-gray-100 overflow-hidden rounded-lg border bg-white"
              >
                <div
                  className="bg-cool-gray-50 relative"
                  style={{ aspectRatio: primaryFrame.aspectRatio }}
                >
                  <Preview
                    image={image}
                    alt={`${fileName} ${primaryFrame.label} 미리보기`}
                    className="size-full object-cover"
                  />
                  {representativeLabel && index === 0 ? (
                    <span className="bg-primary-200 absolute top-2 left-2 rounded px-2 py-1 text-xs font-bold text-white">
                      대표 이미지
                    </span>
                  ) : null}
                  <span className="absolute right-2 bottom-2 rounded bg-black/60 px-2 py-1 text-xs font-semibold text-white">
                    {primaryFrame.label}
                  </span>
                </div>
                <div className="space-y-2 p-3">
                  {secondaryFrames.length > 0 ? (
                    <div className="flex flex-wrap gap-3">
                      {secondaryFrames.map((frame) => (
                        <figure
                          key={frame.label}
                          className="flex items-center gap-1.5"
                        >
                          <Preview
                            image={image}
                            alt={`${fileName} ${frame.label} 미리보기`}
                            className="h-12 rounded-[5px] object-cover"
                            style={{ aspectRatio: frame.aspectRatio }}
                          />
                          <figcaption className="text-cool-gray-500 text-xs">
                            {frame.label}
                          </figcaption>
                        </figure>
                      ))}
                    </div>
                  ) : null}
                  <p className="text-cool-gray-800 truncate text-sm font-semibold">
                    {fileName}
                  </p>
                  <div className="flex flex-wrap gap-1">
                    <SmallButton
                      label={`${fileName} 앞으로 이동`}
                      disabled={index === 0}
                      onClick={() => move(index, -1)}
                    >
                      앞으로
                    </SmallButton>
                    <SmallButton
                      label={`${fileName} 뒤로 이동`}
                      disabled={index === value.length - 1}
                      onClick={() => move(index, 1)}
                    >
                      뒤로
                    </SmallButton>
                    <SmallButton
                      label={`${fileName} 삭제`}
                      onClick={() => {
                        setLimitError('')
                        onChange(value.filter((_, i) => i !== index))
                      }}
                    >
                      삭제
                    </SmallButton>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      ) : null}

      {items.length > 0 ? (
        <ul className="space-y-2">
          {items.map((item) => (
            <li
              key={item.id}
              className="border-cool-gray-100 flex items-center gap-3 rounded-md border p-3"
            >
              {item.status !== 'invalid' ? (
                <Preview
                  image={item}
                  alt=""
                  className="size-12 rounded object-cover"
                />
              ) : null}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">
                  {item.file.name}
                </p>
                <p className="text-cool-gray-500 text-xs">
                  {item.status === 'pending' ? '업로드 중…' : item.error}
                </p>
              </div>
              {item.status === 'failed' ? (
                <SmallButton
                  label={`${item.file.name} 다시 시도`}
                  onClick={() => void retry(item.id)}
                >
                  다시 시도
                </SmallButton>
              ) : null}
              <SmallButton
                label={`${item.file.name} 항목 삭제`}
                onClick={() => {
                  setLimitError('')
                  remove(item.id)
                }}
              >
                제거
              </SmallButton>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  )
}

const SmallButton = ({
  label,
  disabled = false,
  children,
  onClick,
}: {
  label: string
  disabled?: boolean
  children: string
  onClick: () => void
}) => (
  <button
    type="button"
    aria-label={label}
    disabled={disabled}
    onClick={onClick}
    className="border-cool-gray-100 text-cool-gray-600 rounded border px-2 py-1 text-xs font-semibold disabled:opacity-40"
  >
    {children}
  </button>
)
