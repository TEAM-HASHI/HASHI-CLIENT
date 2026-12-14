import { useState } from 'react'
import { Button, Dialog } from '@hashi/hds-ui'

interface NoticePublicationDialogProps {
  open: boolean
  noticeTitle: string
  isPending: boolean
  isBlocked: boolean
  onOpenChange: (open: boolean) => void
  onPublish: () => void
}

export const NoticePublicationDialog = ({
  open,
  noticeTitle,
  isPending,
  isBlocked,
  onOpenChange,
  onPublish,
}: NoticePublicationDialogProps) => {
  const [isPushSelected, setIsPushSelected] = useState(false)
  const [pushBody, setPushBody] = useState('')
  const [isAdvertising, setIsAdvertising] = useState(false)

  return (
    <Dialog.Root
      type="alertdialog"
      open={open}
      onOpenChange={(next) => {
        if (!isPending) onOpenChange(next)
      }}
    >
      <Dialog.Content className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <form
          className="space-y-5"
          onSubmit={(event) => {
            event.preventDefault()
            // 푸시 발송 API 계약 확정 전에는 기존 게시 요청으로 대체하지 않는다.
            if (isPending || isBlocked || isPushSelected) return
            onPublish()
          }}
        >
          <Dialog.Header>
            <Dialog.Title>공지사항을 게시할까요?</Dialog.Title>
            <Dialog.Description>
              게시하면 사용자 공지사항 목록에 표시됩니다.
            </Dialog.Description>
          </Dialog.Header>
          <fieldset disabled={isPending} className="min-w-0 space-y-4">
            <label className="text-cool-gray-700 flex items-center gap-2 text-sm font-semibold">
              <input
                type="checkbox"
                className="accent-primary-200 size-4"
                checked={isPushSelected}
                onChange={(event) => setIsPushSelected(event.target.checked)}
              />
              푸시 알림 발송
            </label>
            {isPushSelected && (
              <div className="border-cool-gray-100 space-y-4 rounded-md border p-4">
                <label className="flex min-w-0 flex-col gap-1 text-sm">
                  <span className="text-cool-gray-500 text-xs font-semibold">
                    푸시 제목
                  </span>
                  <input
                    aria-label="푸시 제목"
                    className="border-cool-gray-100 bg-cool-gray-50 h-10 w-full rounded-md border px-3"
                    value={noticeTitle}
                    readOnly
                  />
                  <span className="text-cool-gray-500 text-xs">
                    공지 제목을 그대로 사용합니다.
                  </span>
                </label>
                <label className="flex flex-col gap-1 text-sm">
                  <span className="text-cool-gray-500 text-xs font-semibold">
                    푸시 본문
                  </span>
                  <textarea
                    className="border-cool-gray-100 focus:border-primary-200 min-h-28 w-full resize-y rounded-md border px-3 py-2 leading-6"
                    value={pushBody}
                    required
                    placeholder="사용자에게 전달할 알림 내용을 입력해주세요."
                    onChange={(event) => setPushBody(event.target.value)}
                  />
                </label>
                <label className="text-cool-gray-700 flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="accent-primary-200 size-4"
                    checked={isAdvertising}
                    onChange={(event) => setIsAdvertising(event.target.checked)}
                  />
                  광고성 푸시
                </label>
                <p
                  role="status"
                  className="text-cool-gray-600 text-xs leading-5"
                >
                  푸시 발송은 아직 지원되지 않습니다. 푸시 발송을 해제하면
                  공지만 게시할 수 있습니다.
                </p>
              </div>
            )}
          </fieldset>
          <Dialog.Footer>
            <Button
              variant="neutral"
              size="sm"
              type="button"
              disabled={isPending}
              onClick={() => onOpenChange(false)}
            >
              취소
            </Button>
            <Button
              size="sm"
              type="submit"
              disabled={isPending || isBlocked || isPushSelected}
              loading={isPending}
            >
              게시
            </Button>
          </Dialog.Footer>
        </form>
      </Dialog.Content>
    </Dialog.Root>
  )
}
