import { Button } from '@hashi/hds-ui'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { exchangeRatesApi } from '@/pages/exchangeRates/exchangeRatesApi'
import {
  getSeoulDate,
  toCorrection,
} from '@/pages/exchangeRates/exchangeRateForm'
import { AdminPagination } from '@/shared/components/AdminPagination'
import { AdminTable } from '@/shared/components/AdminTable'
import { ConfirmDialog } from '@/shared/components/ConfirmDialog'
import { PageHeader } from '@/shared/components/PageHeader'

const historyKey = ['admin', 'exchange-rates'] as const
const sourceLabels: Record<string, string> = {
  BANK: '은행 고시',
  CARRY: '이월',
  MANUAL: '수동 보정',
}
const columns = [
  { key: 'appliedDate', label: '적용일' },
  { key: 'quotedDate', label: '고시일' },
  { key: 'rate', label: '100엔당 원화' },
  { key: 'source', label: '반영 방식' },
  { key: 'admin', label: '관리자 ID' },
  { key: 'createdAt', label: '변경 시각' },
]
const inputClassName =
  'border-cool-gray-200 mt-1 block w-full rounded-md border bg-white px-3 py-2'
const formatTime = (value?: string) => {
  const time = value ? new Date(value) : null
  return time && Number.isFinite(time.valueOf())
    ? new Intl.DateTimeFormat('ko-KR', {
        timeZone: 'Asia/Seoul',
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(time)
    : '-'
}

export const ExchangeRatesPage = () => {
  const [page, setPage] = useState(0)
  const today = getSeoulDate()
  const [appliedDate, setAppliedDate] = useState(today)
  const [quotedDate, setQuotedDate] = useState(today)
  const [rate, setRate] = useState('')
  const [pending, setPending] = useState<ReturnType<typeof toCorrection>>(null)
  const [message, setMessage] = useState('')
  const client = useQueryClient()
  const history = useQuery({
    queryKey: [...historyKey, page],
    queryFn: ({ signal }) => exchangeRatesApi.history(page, signal),
  })
  const save = useMutation({
    mutationFn: exchangeRatesApi.correct,
    onSuccess: () => {
      setPending(null)
      setRate('')
      setPage(0)
      setMessage('환율을 보정했습니다.')
    },
    onSettled: () => client.invalidateQueries({ queryKey: historyKey }),
  })
  const correction = toCorrection(appliedDate, quotedDate, rate, today)
  const revisions = history.data?.revisions ?? []

  return (
    <>
      <PageHeader
        title="환율 관리"
        description="엔화 환율 적용 이력과 예외 보정을 관리합니다."
      />
      <div className="space-y-5 px-5 py-5 lg:px-8">
        <form
          className="border-cool-gray-100 space-y-4 rounded-lg border bg-white p-4"
          onSubmit={(event) => {
            event.preventDefault()
            if (!correction) return
            save.reset()
            setMessage('')
            setPending(correction)
          }}
        >
          <h2 className="font-bold">수동 보정</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="text-sm font-semibold">
              적용일
              <input
                type="date"
                className={inputClassName}
                value={appliedDate}
                max={today}
                onChange={(event) => setAppliedDate(event.target.value)}
                required
              />
            </label>
            <label className="text-sm font-semibold">
              고시일
              <input
                type="date"
                className={inputClassName}
                value={quotedDate}
                max={appliedDate || today}
                onChange={(event) => setQuotedDate(event.target.value)}
                required
              />
            </label>
            <label className="text-sm font-semibold">
              100엔당 원화
              <input
                className={inputClassName}
                inputMode="decimal"
                value={rate}
                onChange={(event) => setRate(event.target.value)}
                required
              />
            </label>
          </div>
          <Button
            type="submit"
            size="sm"
            disabled={!correction || Boolean(pending)}
          >
            보정 확인
          </Button>
          {message && <p role="status">{message}</p>}
        </form>
        <AdminTable
          columns={columns}
          tableClassName="w-full min-w-[700px]"
          isLoading={history.isPending}
          isError={history.isError}
          isEmpty={!revisions.length}
          onRetry={() => void history.refetch()}
          emptyTitle="환율 이력이 없습니다"
          emptyDescription="자동 고시 또는 수동 보정이 반영되면 여기에 표시됩니다."
        >
          {revisions.map((revision) => (
            <tr key={revision.id} className="border-cool-gray-100 text-sm">
              <td className="px-3 py-3">
                {revision.quote?.appliedDate ?? '-'}
              </td>
              <td className="px-3 py-3">{revision.quote?.quotedDate ?? '-'}</td>
              <td className="px-3 py-3">
                {revision.quote?.krwPer100Jpy?.toLocaleString('ko-KR', {
                  maximumFractionDigits: 4,
                }) ?? '-'}
              </td>
              <td className="px-3 py-3">
                {sourceLabels[revision.source ?? ''] ?? '-'}
              </td>
              <td className="px-3 py-3">{revision.adminId ?? '-'}</td>
              <td className="px-3 py-3">{formatTime(revision.createdAtUtc)}</td>
            </tr>
          ))}
        </AdminTable>
        <AdminPagination
          currentPage={page}
          totalPages={history.data?.totalPages ?? 0}
          isDisabled={history.isFetching}
          onPageChange={setPage}
        />
      </div>
      {pending && (
        <ConfirmDialog
          open
          title="환율을 보정할까요?"
          confirmLabel="보정 적용"
          description={`${pending.appliedDate} 적용 환율을 100엔당 ${pending.body.krwPer100Jpy}원으로 변경합니다. 고시일: ${pending.body.quotedDate}.`}
          loading={save.isPending}
          confirmDisabled={save.isError}
          onCancel={() => setPending(null)}
          onConfirm={() => save.mutate(pending)}
        >
          {save.error && (
            <p role="alert">
              {save.error.message} 저장 여부가 불확실하면 이력을 먼저
              확인해주세요.
            </p>
          )}
        </ConfirmDialog>
      )}
    </>
  )
}
