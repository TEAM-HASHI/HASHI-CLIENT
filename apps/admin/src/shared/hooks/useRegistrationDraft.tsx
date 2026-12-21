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
  const [key] = useState(() => {
    const id = getAdminSession()?.loginId
    return create && id ? 'v1:' + kind + ':' + id : null
  })
  const [loading, setLoading] = useState(!!key)
  const [existing, setExisting] = useState<SavedRegistration<T>>()
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState<number>()
  const [error, setError] = useState(false)
  const [restored, setRestored] = useState(false)
  const previousStep = useRef(step)
  const queued = useRef<null | (() => Promise<boolean>)>(null)
  const revision = useRef(0)
  const dirty = changed || restored || uploading
  const blocked = loading || !!existing || busy || pending || confirm

  useEffect(() => {
    if (!key) return
    let live = true
    registrationStore
      .read<T>(key)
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
  }, [key])

  const save = async () => {
    if (!key) return false
    queued.current = null
    const id = ++revision.current
    const savedAt = Date.now()
    try {
      await registrationStore.write(key, {
        form,
        title,
        step,
        savedAt,
        hadLocation,
      })
      if (id === revision.current) {
        setSaved(savedAt)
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
    if (key) await registrationStore.remove(key)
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

  const controls =
    !create && !confirm ? null : (
      <div className="mb-4 text-sm">
        {loading ? (
          <p>임시저장 확인 중…</p>
        ) : existing ? (
          <div className="rounded-xl bg-orange-50 p-5">
            <p className="font-bold">
              작성 중인 {kind === 'restaurant' ? '식당' : '매거진'}이 있어요
            </p>
            <p className="mt-3 truncate font-semibold">
              {existing.title || '제목 없음'}
            </p>
            <p className="my-2 text-xs">
              {new Date(existing.savedAt).toLocaleString('ko-KR')} 저장{' '}
              {kind === 'restaurant' && ' · ' + (existing.step + 1) + '단계'}
            </p>
            {existing.hadLocation && (
              <p>위치 선택은 만료될 수 있어 1단계에서 다시 확인해주세요.</p>
            )}
            <div className="mt-3 flex gap-4">
              <button
                type="button"
                className="bg-primary-200 rounded-lg px-4 py-2 font-bold text-white"
                onClick={() => {
                  restore(existing)
                  setRestored(true)
                  setSaved(existing.savedAt)
                  setExisting(undefined)
                }}
              >
                이어서 작성
              </button>
              <button
                type="button"
                onClick={() => {
                  if (
                    window.confirm('임시저장 내용을 삭제하고 새로 작성할까요?')
                  )
                    void remove()
                      .then(() => setExisting(undefined))
                      .catch(() => setError(true))
                }}
              >
                삭제 후 새로 작성
              </button>
            </div>
          </div>
        ) : confirm ? (
          <div
            role="alertdialog"
            aria-label="작성 종료"
            className="rounded-xl bg-orange-50 p-4"
          >
            <p className="font-bold">작성을 종료할까요?</p>
            {uploading && <p>업로드 중인 이미지는 저장되지 않아요.</p>}
            <div className="mt-3 flex flex-wrap gap-4">
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirm(false)}
              >
                계속 작성
              </button>
              {key && (
                <button
                  type="button"
                  className="text-primary-200 font-bold"
                  disabled={busy || uploading}
                  onClick={() => void finish(true)}
                >
                  임시저장 후 나가기
                </button>
              )}
              <button
                type="button"
                disabled={busy}
                className="text-red-600"
                onClick={() => void finish(false)}
              >
                작성 내용 삭제
              </button>
            </div>
          </div>
        ) : (
          key && (
            <div className="bg-cool-gray-50 flex items-center justify-between rounded-lg px-4 py-3">
              <span role="status">
                {saved
                  ? '마지막 저장 ' + new Date(saved).toLocaleTimeString('ko-KR')
                  : '이 브라우저에 자동 저장돼요'}
              </span>
              <button
                type="button"
                className="text-primary-200 font-bold"
                disabled={!dirty || pending || uploading}
                onClick={() => void save()}
              >
                임시저장
              </button>
            </div>
          )
        )}
        {error && (
          <p role="alert" className="text-red-600">
            임시저장에 문제가 있어요. 브라우저 저장 공간을 확인해주세요.
          </p>
        )}
      </div>
    )
  return { controls, blocked, requestClose, success }
}
