import { useId, useState } from 'react'
import { Button, Dialog } from '@hashi/hds-ui'
import type { SendNoticePushBody } from '@/pages/notices/api/noticeApi'
import {
  NOTICE_PUSH_BODY_MAX_LENGTH,
  validateNoticePushBody,
} from '@/pages/notices/noticePushForm'

interface NoticePublicationDialogProps {
  open: boolean
  noticeTitle: string
  isPublished: boolean
  isPending: boolean
  isBlocked: boolean
  error: string
  retryAfterSeconds: number
  onOpenChange: (open: boolean) => void
  onPublish: (push?: SendNoticePushBody) => void
}

export const NoticePublicationDialog = ({
  open,
  noticeTitle,
  isPublished,
  isPending,
  isBlocked,
  error,
  retryAfterSeconds,
  onOpenChange,
  onPublish,
}: NoticePublicationDialogProps) => {
  const [isPushSelected, setIsPushSelected] = useState(false)
  const [pushBody, setPushBody] = useState('')
  const [isAdvertising, setIsAdvertising] = useState(false)
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState(false)
  const descriptionId = useId()
  const wantsPush = isPublished || isPushSelected
  const validation = wantsPush ? validateNoticePushBody(pushBody) : undefined
  const isWaiting = wantsPush && retryAfterSeconds > 0
  const inputError =
    (hasAttemptedSubmit || pushBody.length > NOTICE_PUSH_BODY_MAX_LENGTH) &&
    validation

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
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            setHasAttemptedSubmit(true)
            if (isPending || isBlocked || isWaiting || validation) return
            onPublish(
              wantsPush
                ? { body: pushBody, advertising: isAdvertising }
                : undefined,
            )
          }}
        >
          <Dialog.Header>
            <Dialog.Title>
              {isPublished
                ? '공지 푸시를 발송할까요?'
                : '공지사항을 게시할까요?'}
            </Dialog.Title>
            <Dialog.Description>
              {isPublished
                ? '게시된 공지의 푸시 발송을 요청합니다.'
                : '게시하면 사용자 공지사항 목록에 표시됩니다.'}
            </Dialog.Description>
          </Dialog.Header>
          {error && (
            <p
              role="alert"
              className="text-error bg-error/5 rounded-md p-3 text-sm"
            >
              {error}
            </p>
          )}
          <fieldset disabled={isPending} className="min-w-0 space-y-4">
            {!isPublished && (
              <label className="text-cool-gray-700 flex items-center gap-2 text-sm font-semibold">
                <input
                  type="checkbox"
                  className="accent-primary-200 size-4"
                  checked={isPushSelected}
                  onChange={(event) => setIsPushSelected(event.target.checked)}
                />
                푸시 알림 발송
              </label>
            )}
            {wantsPush && (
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
                    aria-label="푸시 본문"
                    className="border-cool-gray-100 focus:border-primary-200 min-h-28 w-full resize-y rounded-md border px-3 py-2 leading-6"
                    value={pushBody}
                    required
                    aria-invalid={Boolean(inputError)}
                    aria-describedby={descriptionId}
                    placeholder="사용자에게 전달할 알림 내용을 입력해주세요."
                    onChange={(event) => setPushBody(event.target.value)}
                  />
                  <span
                    id={descriptionId}
                    className="text-cool-gray-500 text-xs"
                  >
                    {inputError ||
                      `${pushBody.length}/${NOTICE_PUSH_BODY_MAX_LENGTH}자 · 공백만으로 입력할 수 없습니다.`}
                  </span>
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
                  {isWaiting
                    ? `같은 공지의 푸시는 ${retryAfterSeconds}초 후 다시 요청할 수 있습니다.`
                    : '요청 접수 후 알림 전달까지 시간이 걸릴 수 있습니다. 같은 공지는 1분 뒤 다시 요청할 수 있습니다.'}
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
              disabled={
                isPending || isBlocked || isWaiting || Boolean(validation)
              }
              loading={isPending}
            >
              {isPublished ? '푸시 발송' : '게시'}
            </Button>
          </Dialog.Footer>
        </form>
      </Dialog.Content>
    </Dialog.Root>
  )
}
