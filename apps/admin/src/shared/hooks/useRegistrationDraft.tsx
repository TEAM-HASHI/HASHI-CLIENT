import { CheckIcon, ClockLineIcon } from '@hashi/hds-icons'
import { Button } from '@hashi/hds-ui'
import { useEffect, useRef, useState } from 'react'
import { getAdminSession } from '@/shared/auth/adminSession'
import {
  registrationStore,
  type SavedRegistration,
} from '@/shared/hooks/registrationStore'

interface Options<T> {
  kind: 'restaurant' | 'magazine'
  create: boolean
  title: string
  form: T
  step?: number
  hadLocation?: boolean
  pending: boolean
  uploading: boolean
  changed: boolean
  restore: (draft: SavedRegistration<T>) => void
  close: () => void
}

export function useRegistrationDraft<T>({
  kind,
  create,
  title,
  form,
  step = 0,
  hadLocation = false,
  pending,
  uploading,
  changed,
  restore,
  close,
}: Options<T>) {
  const [keys] = useState(() => {
    const id = getAdminSession()?.loginId
    if (!create || !id) return null
    return {
      production: `fileKey-v1:${kind}:${id}`,
      previous: `v1:${kind}:${id}`,
    }
  })
  const key = keys?.production
  const [loading, setLoading] = useState(!!key)
  const [existing, setExisting] = useState<SavedRegistration<T>>()
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState<SavedRegistration<T>>()
  const [error, setError] = useState(false)
  const [restored, setRestored] = useState(false)
  const previousStep = useRef(step)
  const queued = useRef<null | (() => Promise<boolean>)>(null)
  const revision = useRef(0)
  const dirty = changed || restored || uploading
  const blocked = loading || !!existing || busy || pending || confirm

  useEffect(() => {
    if (!keys) return
    let live = true
    registrationStore
      .read<T>(keys.production)
      .then((data) => data ?? registrationStore.read<T>(keys.previous))
      .then((data) => {
        if (live) setExisting(data)
      })
      .catch(() => {
        if (live) setError(true)
      })
      .finally(() => {
        if (live) setLoading(false)
      })
    return () => {
      live = false
    }
  }, [keys])

  const save = async () => {
    if (!key) return false
    queued.current = null
    const id = ++revision.current
    const savedAt = Date.now()
    try {
      const snapshot = {
        form,
        title,
        step,
        savedAt,
        hadLocation,
      }
      await registrationStore.write(key, snapshot)
      if (id === revision.current) {
        setSaved(snapshot)
        setError(false)
      }
      return true
    } catch {
      if (id === revision.current) setError(true)
      return false
    }
  }

  useEffect(() => {
    if (!key || !dirty || loading || existing) return
    queued.current = save
    if (previousStep.current !== step) {
      previousStep.current = step
      void save()
      return
    }
    const timer = setTimeout(() => void queued.current?.(), 800)
    return () => clearTimeout(timer)
    // Only changes to the stored fields schedule writes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, dirty, loading, existing, form, title, step, hadLocation])

  useEffect(() => {
    const flush = () => {
      void queued.current?.()
    }
    window.addEventListener('pagehide', flush)
    return () => {
      window.removeEventListener('pagehide', flush)
      flush()
    }
  }, [])

  useEffect(() => {
    if (!dirty && !pending) return
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty, pending])

  const remove = async () => {
    queued.current = null
    revision.current++
    if (keys) await registrationStore.remove(keys.production, keys.previous)
  }
  const success = () => {
    void remove().catch(() =>
      window.alert(
        '등록은 완료됐지만 임시저장 삭제에 실패했어요. 다시 등록하지 마세요.',
      ),
    )
    close()
  }
  const requestClose = () => {
    if (pending || busy) return
    if (confirm) return setConfirm(false)
    if (!dirty || existing) return close()
    setConfirm(true)
  }
  const finish = async (keep: boolean) => {
    setBusy(true)
    try {
      if (keep) {
        if (!(await save())) return
      } else if (key && !error) await remove()
      else if (key) {
        try {
          await remove()
        } catch {
          if (
            !window.confirm(
              '저장소에 접근할 수 없어 이전 초안이 남을 수 있어요. 그래도 닫을까요?',
            )
          )
            return
        }
      }
      close()
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }

  const compact = loading || !!existing || confirm
  const current =
    saved &&
    saved.form === form &&
    saved.step === step &&
    saved.hadLocation === hadLocation
  const handleStartOver = async () => {
    if (!window.confirm('임시저장 내용을 삭제하고 새로 작성할까요?')) return
    setBusy(true)
    try {
      await remove()
      setExisting(undefined)
      setError(false)
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }
  const controls =
    !create && !confirm ? null : (
      <div className="text-cool-gray-900 text-sm">
        {loading ? (
          <p role="status">임시저장 확인 중…</p>
        ) : existing ? (
          <>
            <h3 className="text-xl font-bold tracking-tight">
              이어서 작성할까요?
            </h3>
            <p className="text-cool-gray-600 mt-2">
              이 브라우저에 임시저장한 내용이 있어요.
            </p>
            <div className="bg-cool-gray-50 my-5 rounded-xl p-4">
              <p className="font-bold wrap-anywhere">
                {existing.title || '제목 없음'}
              </p>
              <div className="text-cool-gray-600 mt-2 flex flex-wrap items-center gap-2 text-xs">
                <ClockLineIcon aria-hidden="true" className="size-4" />
                {new Date(existing.savedAt).toLocaleString('ko-KR', {
                  month: 'long',
                  day: 'numeric',
                  hour: 'numeric',
                  minute: '2-digit',
                })}{' '}
                저장
                {kind === 'restaurant' && (
                  <span className="border-cool-gray-200 border-l pl-2">
                    {existing.step + 1}단계까지 작성
                  </span>
                )}
              </div>
              {existing.hadLocation && (
                <p className="mt-3">
                  저장된 위치는 1단계에서 다시 확인해주세요.
                </p>
              )}
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                variant="neutral"
                disabled={busy}
                onClick={() => void handleStartOver()}
              >
                삭제 후 새로 작성
              </Button>
              <Button
                disabled={busy}
                onClick={() => {
                  restore(existing)
                  setRestored(true)
                  setSaved(existing)
                  setExisting(undefined)
                }}
              >
                이어서 작성
              </Button>
            </div>
          </>
        ) : confirm ? (
          <div role="alertdialog" aria-label="작성 종료">
            <h3 className="text-xl font-bold tracking-tight">
              작성을 종료할까요?
            </h3>
            <p className="text-cool-gray-600 mt-2 leading-6">
              {uploading
                ? '이미지 업로드가 끝나면 임시저장할 수 있어요.'
                : key
                  ? '임시저장하면 이 브라우저에서 이어서 작성할 수 있어요.'
                  : '저장하지 않고 나가면 변경한 내용이 사라져요.'}
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              <Button
                className="flex-1"
                variant={key ? 'neutral' : 'primary'}
                disabled={busy}
                onClick={() => setConfirm(false)}
              >
                계속 작성
              </Button>
              {key && (
                <Button
                  className="flex-1"
                  disabled={busy || uploading}
                  onClick={() => void finish(true)}
                >
                  임시저장 후 나가기
                </Button>
              )}
            </div>
            <div className="border-cool-gray-100 mt-5 border-t pt-4 text-center">
              <button
                type="button"
                disabled={busy}
                className="cursor-pointer px-3 py-1 font-semibold text-red-600 hover:underline"
                onClick={() => void finish(false)}
              >
                작성 내용 삭제
              </button>
            </div>
          </div>
        ) : (
          key && (
            <div className="bg-cool-gray-50 flex items-center justify-between gap-2 rounded-xl py-2 pr-2 pl-4">
              <span
                role="status"
                className="flex items-center gap-2 text-xs font-medium"
              >
                {current && !error && !uploading ? (
                  <CheckIcon
                    aria-hidden="true"
                    className="size-5 shrink-0 rounded-full bg-emerald-100 text-emerald-800"
                  />
                ) : (
                  <ClockLineIcon
                    aria-hidden="true"
                    className="size-5 shrink-0"
                  />
                )}
                {error
                  ? '임시저장 실패'
                  : uploading
                    ? '이미지 업로드 중…'
                    : current
                      ? '마지막 저장 ' +
                        new Date(saved.savedAt).toLocaleTimeString('ko-KR')
                      : dirty
                        ? '변경 내용 저장 중…'
                        : '이 브라우저에 자동 저장돼요'}
              </span>
              <button
                type="button"
                className="border-cool-gray-200 shrink-0 cursor-pointer rounded-lg border bg-white px-3 py-2 text-xs font-bold disabled:cursor-default disabled:opacity-50"
                disabled={!dirty || pending || uploading}
                onClick={() => void save()}
              >
                임시저장
              </button>
            </div>
          )
        )}
        {error && (
          <p role="alert" className="mt-3 text-red-600">
            임시저장에 문제가 있어요. 브라우저 저장 공간을 확인해주세요.
          </p>
        )}
      </div>
    )
  return { controls, compact, blocked, requestClose, success }
}
