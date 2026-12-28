import { useEffect, useRef, useState } from 'react'
import type {
  AdminNotice,
  SendNoticePushBody,
} from '@/pages/notices/api/noticeApi'
import {
  usePublishNoticeMutation,
  useSendNoticePushMutation,
} from '@/pages/notices/queries/noticeQueries'
import { noticeErrorMessage } from '@/pages/notices/noticeForm'
import {
  getNoticePushError,
  validateNoticePushBody,
} from '@/pages/notices/noticePushForm'

interface NoticePublicationInput {
  id: number
  isPublished: boolean
  push?: SendNoticePushBody
}

export const useNoticePublication = (
  onPublished: (notice: AdminNotice) => void,
) => {
  const publish = usePublishNoticeMutation()
  const sendPush = useSendNoticePushMutation()
  const inFlight = useRef(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [retryAt, setRetryAt] = useState(0)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (!retryAt) return
    const timer = window.setInterval(() => {
      const current = Date.now()
      setNow(current)
      if (current >= retryAt) window.clearInterval(timer)
    }, 1000)
    return () => window.clearInterval(timer)
  }, [retryAt])

  const startCooldown = () => {
    const current = Date.now()
    setNow(current)
    setRetryAt(current + 60_000)
  }

  const submit = async ({ id, isPublished, push }: NoticePublicationInput) => {
    if (inFlight.current || (push && Date.now() < retryAt)) return false
    const validation = push && validateNoticePushBody(push.body)
    if (validation) {
      setError(validation)
      return false
    }
    inFlight.current = true
    setError('')
    setMessage('')
    let publishedNow = false
    try {
      if (!isPublished) {
        try {
          const notice = await publish.mutateAsync(id)
          onPublished(notice)
          publishedNow = true
        } catch (cause) {
          setError(noticeErrorMessage(cause))
          return false
        }
      }
      if (!push) {
        setMessage('공지사항을 게시했습니다.')
        return true
      }
      try {
        await sendPush.mutateAsync({ id, body: push })
        startCooldown()
        setMessage('푸시 발송 요청이 접수되었습니다.')
        return true
      } catch (cause) {
        const failure = getNoticePushError(cause)
        if (failure.shouldWait) startCooldown()
        const prefix = publishedNow ? '공지사항은 게시되었습니다. ' : ''
        setError(prefix + failure.message)
        return false
      }
    } finally {
      inFlight.current = false
    }
  }

  return {
    submit,
    error,
    message,
    isPending: publish.isPending || sendPush.isPending,
    retryAfterSeconds: Math.max(0, Math.ceil((retryAt - now) / 1000)),
  }
}
