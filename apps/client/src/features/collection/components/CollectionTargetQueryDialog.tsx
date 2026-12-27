import { runWithCollectionSession } from '@/features/collection/utils/collectionSession'

import { getAuthSessionVersion } from '@/shared/auth/authSession'
import { useCollectionSessionVersion } from '@/features/collection/hooks/useCollectionSessionVersion'

import { CheckIcon } from '@hashi/hds-icons'
import { Button, showToast } from '@hashi/hds-ui'
import { useQuery } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'

import { getCollectionMovePlan } from '@/features/collection/api/getCollectionMovePlan'
import { isValidCollectionId } from '@/features/collection/api/collectionReadContracts'
import { CollectionTargetDialogView } from '@/features/collection/components/CollectionTargetDialogView'
import {
  useMoveSavedRestaurantsMutation,
  useUpdateRestaurantCollectionsMutation,
} from '@/features/collection/mutations/useCollectionManagementMutations'
import { collectionQueryKeys } from '@/features/collection/queries/collectionQueryKeys'
import { useCollectionQuery } from '@/features/collection/queries/useCollectionQuery'
import { useCollectionsInfiniteQuery } from '@/features/collection/queries/useCollectionsInfiniteQuery'
import { mapCollectionSummary } from '@/features/collection/utils/collectionReadAdapters'
import {
  clearCreatedCollectionSaveTarget,
  getCreatedCollectionSaveTarget,
  getCollectionSaveRestaurantId,
  getCollectionSaveChanges,
  getCollectionSaveSelectedId,
  getCollectionSaveState,
} from '@/features/collection/utils/collectionNavigation'
import { checkHasHttpStatus, HttpStatusError } from '@/shared/api/apiError'
import { getErrorPresentation } from '@/shared/api/errorPresentation'
import { useAuthStatus, useInfiniteScrollTrigger } from '@/shared/hooks'
import { captureError } from '@/shared/lib/sentry'
import type { NativeBackHandler } from '@/shared/navigation/nativeNavigation'

type CollectionTargetQueryDialogProps = {
  onClose: NativeBackHandler
  createState?: unknown
} & (
  | { mode: 'save'; restaurantId: number }
  | {
      mode: 'move'
      sourceCollectionId: number
      restaurantIds: readonly number[]
      onMoved?: (ids: readonly number[]) => void
    }
)

export const CollectionTargetQueryDialog = (
  props: CollectionTargetQueryDialogProps,
) => {
  const sessionVersion = useCollectionSessionVersion()
  const [initialSessionVersion] = useState(sessionVersion)
  return (
    <CollectionTargetQueryDialogContent
      key={sessionVersion}
      {...props}
      restoreSelection={initialSessionVersion === sessionVersion}
    />
  )
}

const CollectionTargetQueryDialogContent = (
  props: CollectionTargetQueryDialogProps & { restoreSelection: boolean },
) => {
  const sessionVersion = useCollectionSessionVersion()
  const location = useLocation()
  const { isAuthenticated } = useAuthStatus()
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  const restoreState = props.restoreSelection ? location.state : null
  const [createdTarget] = useState(() =>
    props.mode === 'save' &&
    getCollectionSaveRestaurantId(restoreState) === String(props.restaurantId)
      ? getCreatedCollectionSaveTarget(restoreState)
      : undefined,
  )
  useEffect(() => {
    if (createdTarget) clearCreatedCollectionSaveTarget(createdTarget)
  }, [createdTarget])
  const [selectedId, setSelectedId] = useState(
    () => createdTarget?.id ?? getCollectionSaveSelectedId(restoreState),
  )
  const [saveChanges, setSaveChanges] = useState(() => ({
    ...getCollectionSaveChanges(restoreState),
    ...(createdTarget && { [createdTarget.id]: true }),
  }))
  const [listRoot, setListRoot] = useState<HTMLDivElement | null>(null)
  const moving = props.mode === 'move'
  const restaurantIds = props.mode === 'move' ? props.restaurantIds : []
  const sourceId = props.mode === 'move' ? props.sourceCollectionId : null
  const validInputs =
    props.mode === 'save'
      ? isValidCollectionId(props.restaurantId)
      : isValidCollectionId(sourceId) &&
        restaurantIds.length > 0 &&
        restaurantIds.every(isValidCollectionId)
  const enabled = isAuthenticated && validInputs
  const listQuery = useCollectionsInfiniteQuery(
    enabled
      ? {
          size: 20,
          ...(props.mode === 'save' && { restaurantId: props.restaurantId }),
        }
      : null,
  )
  const sourceQuery = useCollectionQuery(enabled && moving ? sourceId : null)
  const sourceOwned = sourceQuery.data?.owner === true && !sourceQuery.error
  const collections = (listQuery.data?.pages ?? []).flatMap((page) =>
    (page.collections ?? []).map(mapCollectionSummary),
  )
  const selected = collections.find(
    (item) => item.id === selectedId && item.id !== String(sourceId),
  )
  const targetId = selected ? Number(selected.id) : null
  const planQuery = useQuery({
    queryKey: collectionQueryKeys.movePlan(
      targetId,
      restaurantIds,
      sessionVersion,
    ),
    queryFn: ({ signal }) => {
      if (
        !isValidCollectionId(targetId) ||
        !restaurantIds.length ||
        !restaurantIds.every(isValidCollectionId)
      )
        throw new Error('Move target is not ready')
      return runWithCollectionSession(sessionVersion, () =>
        getCollectionMovePlan(targetId, restaurantIds, signal),
      )
    },
    enabled: enabled && moving && sourceOwned && isValidCollectionId(targetId),
    staleTime: 0,
    gcTime: 0,
    throwOnError: false,
  })
  const planReady =
    planQuery.isSuccess && !planQuery.isFetching && !planQuery.error
  const updateSaves = useUpdateRestaurantCollectionsMutation(captureError)
  const move = useMoveSavedRestaurantsMutation(captureError)
  const loadMoreRef = useInfiniteScrollTrigger<HTMLDivElement>({
    root: listRoot,
    enabled: enabled && listQuery.hasNextPage && !listQuery.error,
    isLoading: listQuery.isFetching,
    onIntersect: () => {
      if (listQuery.isFetching || !listQuery.hasNextPage || listQuery.error)
        return
      return listQuery.fetchNextPage()
    },
  })
  const sourceError =
    sourceQuery.error ??
    (sourceQuery.data && !sourceOwned
      ? sourceQuery.data.owner === false
        ? new HttpStatusError(403)
        : new Error('Missing collection ownership')
      : null)
  const feedbackError = moving
    ? (sourceError ?? planQuery.error)
    : selected && selected.saved === undefined
      ? new Error('Missing saved status')
      : null
  const feedback = () => {
    if (!moving || !selected) return ''
    if (planQuery.isFetching) return '불러오는 중…'
    if (!planReady) return ''
    const count = planQuery.data.duplicateIds.length
    if (!count) return ''
    return restaurantIds.length === 1
      ? '이미 저장된 식당이에요.'
      : `이미 저장된 ${count}곳은 이동하지 않아요.`
  }

  if (!enabled) return null
  return (
    <CollectionTargetDialogView
      title={moving ? '컬렉션 이동' : '컬렉션 저장'}
      collections={collections}
      selectedId={selectedId}
      onSelect={(id) => {
        setSelectedId(id)
        if (moving) return
        const saved = collections.find((item) => item.id === id)?.saved
        if (saved === undefined) return
        setSaveChanges((current) => {
          const next = { ...current }
          const checked = !(current[id] ?? saved)
          if (checked === saved) delete next[id]
          else next[id] = checked
          return next
        })
      }}
      onClose={props.onClose}
      excludeId={moving ? String(sourceId) : undefined}
      createState={
        props.mode === 'save'
          ? {
              ...getCollectionSaveState(
                props.createState ?? location.state,
                String(props.restaurantId),
              ),
              collectionSaveCreationKey: location.key,
              collectionSaveChanges: saveChanges,
            }
          : (props.createState ?? location.state)
      }
      onListMount={setListRoot}
      isChecked={
        moving
          ? undefined
          : (id) =>
              saveChanges[id] ??
              collections.find((item) => item.id === id)?.saved === true
      }
      confirmDisabled={
        !listQuery.data ||
        (!moving && (!Object.keys(saveChanges).length || !!feedbackError)) ||
        (moving &&
          (!sourceOwned || !planReady || !planQuery.data?.movableIds.length))
      }
      confirmLabel={() => (moving ? '이동' : '저장')}
      feedback={feedback}
      notice={
        feedbackError && (
          <div className="mt-3 flex flex-col gap-3">
            <p role="alert" className="typo-body-7 text-primary-400">
              {getErrorPresentation(feedbackError).message}
            </p>
            <Button
              size="sm"
              variant="neutral"
              disabled={
                listQuery.isFetching ||
                sourceQuery.isFetching ||
                planQuery.isFetching
              }
              onClick={() => {
                if (!moving) void listQuery.refetch()
                else if (sourceError) void sourceQuery.refetch()
                else void planQuery.refetch()
              }}
            >
              다시 시도
            </Button>
          </div>
        )
      }
      listStatus={
        <>
          {(listQuery.isPending || listQuery.isFetchingNextPage) && (
            <p role="status" className="typo-body-7 text-primary-200 py-3">
              불러오는 중…
            </p>
          )}
          {listQuery.error && (
            <div className="flex flex-col gap-3 py-3">
              <p role="alert" className="typo-body-7 text-primary-400">
                {getErrorPresentation(listQuery.error).message}
              </p>
              <Button
                size="sm"
                variant="neutral"
                disabled={listQuery.isFetching}
                onClick={() => {
                  if (listQuery.isFetchNextPageError)
                    void listQuery.fetchNextPage()
                  else void listQuery.refetch()
                }}
              >
                다시 시도
              </Button>
            </div>
          )}
          <div aria-hidden="true" className="h-px" ref={loadMoreRef} />
        </>
      }
      onConfirm={async (id) => {
        if (id !== selectedId || !selected || !isValidCollectionId(targetId))
          return
        if (props.mode === 'save') {
          const result = await updateSaves.mutateAsync({
            restaurantId: props.restaurantId,
            changes: saveChanges,
          })
          if (!mounted.current || sessionVersion !== getAuthSessionVersion())
            return
          setSaveChanges((current) => {
            const next = { ...current }
            for (const id of result.completedIds) delete next[id]
            return next
          })
          if (result.error) {
            captureError(result.error)
            throw result.error
          }
          props.onClose()
        } else {
          if (!sourceOwned || !planReady || !planQuery.data.movableIds.length)
            return
          const movedIds = planQuery.data.movableIds
          try {
            await move.mutateAsync({
              collectionId: props.sourceCollectionId,
              body: { targetCollectionId: targetId, restaurantIds: movedIds },
            })
          } catch (cause) {
            if (checkHasHttpStatus(cause) && cause.status === 409)
              void planQuery.refetch()
            throw cause
          }
          if (!mounted.current || sessionVersion !== getAuthSessionVersion())
            return
          props.onMoved?.(movedIds)
          props.onClose()
          showToast({
            icon: <CheckIcon className="text-success size-6.5" />,
            children: '컬렉션 이동이 완료되었어요.',
          })
        }
      }}
    />
  )
}
