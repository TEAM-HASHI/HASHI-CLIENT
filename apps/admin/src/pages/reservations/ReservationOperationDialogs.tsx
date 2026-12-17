import { useState } from 'react'
import { Button } from '@hashi/hds-ui'
import {
  useCompleteReservationRefundMutation,
  useReservationAlternativesQuery,
  useSaveReservationAlternativesMutation,
} from '@/shared/api/adminHooks'
import type { AdminReservationView } from '@/shared/api/reservationViewModel'
import { ConfirmDialog } from '@/shared/components/ConfirmDialog'
import { parsePositiveInteger } from '@/pages/reservations/reservationActions'

const inputClass =
  'border-cool-gray-100 w-full rounded-md border px-3 py-2 text-sm'

const OperationError = ({ error }: { error: unknown }) =>
  error ? (
    <p role="alert" className="text-error mt-2 text-sm">
      {error instanceof Error ? error.message : '요청을 처리하지 못했습니다.'}
    </p>
  ) : null

interface OperationProps {
  reservation: AdminReservationView
  onClose: () => void
}

export const ReservationAlternativesDialog = ({
  reservation,
  onClose,
}: OperationProps) => {
  const query = useReservationAlternativesQuery(reservation.id)
  const save = useSaveReservationAlternativesMutation(reservation.id)
  const [edited, setEdited] = useState<string[] | null>(null)
  const existing = query.data?.restaurants ?? []
  const values =
    edited ??
    [0, 1, 2].map((index) => String(existing[index]?.restaurantId ?? ''))
  const parsed = values
    .filter((value) => value.trim())
    .map(parsePositiveInteger)
  const ids = parsed.filter((id): id is number => id !== null)
  const valid =
    ids.length === parsed.length &&
    new Set(ids).size === ids.length &&
    !ids.includes(reservation.restaurantId)
  const isFailed = reservation.reservationStatus === 'FAILED'
  const unchanged =
    isFailed &&
    ids.length === existing.length &&
    ids.every((id, index) => id === existing[index]?.restaurantId)
  const canSave =
    Boolean(query.data) &&
    !query.isError &&
    !query.isFetching &&
    !save.isPending &&
    valid &&
    !unchanged

  return (
    <ConfirmDialog
      open
      title={isFailed ? '대안 식당 수정' : '예약 실패 처리 및 대안 등록'}
      description={
        isFailed
          ? '대안 식당을 입력한 순서대로 표시합니다. 최대 3곳까지 등록할 수 있습니다.'
          : '저장하면 예약이 실패 상태로 바뀌고 예약자에게 안내될 수 있습니다. 대안이 없으면 비워두세요.'
      }
      confirmLabel={isFailed ? '대안 저장' : '실패 처리'}
      loading={save.isPending}
      confirmDisabled={!canSave}
      onCancel={onClose}
      onConfirm={() => {
        if (canSave) save.mutate(ids, { onSuccess: onClose })
      }}
    >
      {query.isLoading ? (
        <p role="status">대안 식당을 불러오는 중입니다.</p>
      ) : null}
      {query.isError ? (
        <div className="space-y-2">
          <OperationError error={query.error} />
          <Button
            size="sm"
            variant="neutral"
            onClick={() => void query.refetch()}
          >
            다시 조회
          </Button>
        </div>
      ) : null}
      {query.data && !query.isError ? (
        <div className="space-y-2">
          {existing.length ? (
            <p className="text-cool-gray-600 text-sm">
              등록된 대안: {existing.map(({ name }) => name).join(', ')}
            </p>
          ) : null}
          {query.data.rebookedReservationId != null ? (
            <p className="text-cool-gray-600 text-sm">
              재요청 예약: RSV-{query.data.rebookedReservationId}
            </p>
          ) : null}
          {[0, 1, 2].map((index) => (
            <label key={index} className="block space-y-1 text-sm">
              <span>대안 식당 ID {index + 1}</span>
              <input
                className={inputClass}
                inputMode="numeric"
                disabled={save.isPending}
                value={values[index]}
                onChange={(event) => {
                  const value = event.target.value
                  setEdited(
                    values.map((previous, i) =>
                      i === index ? value : previous,
                    ),
                  )
                }}
              />
            </label>
          ))}
          {!valid ? (
            <p role="alert" className="text-error text-sm">
              기존 예약 식당을 제외한 서로 다른 식당 ID를 입력해 주세요.
            </p>
          ) : null}
        </div>
      ) : null}
      <OperationError error={save.error} />
    </ConfirmDialog>
  )
}

export const ReservationRefundDialog = ({
  reservation,
  onClose,
}: OperationProps) => {
  const refund = useCompleteReservationRefundMutation(reservation.id)
  const [amount, setAmount] = useState('')
  const parsedAmount = parsePositiveInteger(amount)
  const valid = parsedAmount !== null && parsedAmount <= reservation.amount

  return (
    <ConfirmDialog
      open
      title="환불 완료를 기록할까요?"
      description="이 작업은 송금하지 않습니다. 실제 송금을 마친 경우에만 기록하세요. 기록 후 금액을 수정할 수 없으며 예약자에게 안내될 수 있습니다."
      confirmLabel="환불 완료 기록"
      loading={refund.isPending}
      confirmDisabled={!valid || refund.isPending}
      onCancel={onClose}
      onConfirm={() => {
        if (valid && !refund.isPending)
          refund.mutate(parsedAmount, { onSuccess: onClose })
      }}
    >
      <label className="block space-y-1 text-sm">
        <span>실제 환불 금액 (원)</span>
        <input
          className={inputClass}
          inputMode="numeric"
          value={amount}
          disabled={refund.isPending}
          onChange={(event) => setAmount(event.target.value)}
        />
      </label>
      <p className="text-cool-gray-600 mt-1 text-xs">
        최대 {reservation.amount.toLocaleString()}원
      </p>
      {amount && !valid ? (
        <p role="alert" className="text-error mt-1 text-sm">
          1원 이상, 결제 금액 이하의 정수를 입력해 주세요.
        </p>
      ) : null}
      <OperationError error={refund.error} />
    </ConfirmDialog>
  )
}
