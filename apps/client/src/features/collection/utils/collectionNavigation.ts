import type {
  CollectionManagementAction,
  CollectionViewState,
} from '@/features/collection/types'
import type { Location } from 'react-router-dom'

import { ROUTES } from '@/app/router/path'
import { isValidCollectionId } from '@/features/collection/api/collectionReadContracts'
import { getAuthSessionVersion } from '@/shared/auth/authSession'

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

type CollectionFilters = Pick<CollectionViewState, 'sort' | 'category'>
let pendingCollectionMapFilters:
  | {
      entryKey: string
      session: number
      filters: CollectionFilters
    }
  | undefined

export const rememberCollectionMapFilters = (
  entryKey: string,
  filters: CollectionFilters,
) => {
  pendingCollectionMapFilters = {
    entryKey,
    filters,
    session: getAuthSessionVersion(),
  }
}

export const consumeCollectionMapFilters = (entryKey: string) => {
  const pending = pendingCollectionMapFilters
  if (pending?.entryKey !== entryKey) return
  pendingCollectionMapFilters = undefined
  if (pending.session === getAuthSessionVersion()) return pending.filters
}

export const getMypageSavedBackSteps = (state: unknown) => {
  const steps = isRecord(state) ? state.mypageSavedBackSteps : undefined
  return typeof steps === 'number' && Number.isSafeInteger(steps) && steps > 0
    ? steps
    : null
}

let createdSaveTarget: { key: string; id: string; session: number } | undefined

export const rememberCreatedCollectionSaveTarget = (
  state: unknown,
  collectionId: number | undefined,
) => {
  if (
    isRecord(state) &&
    typeof state.collectionSaveCreationKey === 'string' &&
    getCollectionSaveRestaurantId(state) &&
    isValidCollectionId(collectionId)
  ) {
    createdSaveTarget = {
      key: state.collectionSaveCreationKey,
      id: String(collectionId),
      session: getAuthSessionVersion(),
    }
  }
}

export const getCreatedCollectionSaveTarget = (state: unknown) =>
  createdSaveTarget &&
  createdSaveTarget.session === getAuthSessionVersion() &&
  isRecord(state) &&
  state.collectionSaveCreationKey === createdSaveTarget.key &&
  getCollectionSaveRestaurantId(state)
    ? createdSaveTarget
    : undefined

export const clearCreatedCollectionSaveTarget = (
  target: NonNullable<typeof createdSaveTarget>,
) => {
  if (createdSaveTarget === target) createdSaveTarget = undefined
}

export const getCollectionSaveState = (
  state: unknown,
  restaurantId: string | null,
  selectedId: string | null = null,
) => ({
  ...(isRecord(state) ? state : {}),
  collectionSaveRestaurantId: restaurantId,
  collectionSaveSelectedId: selectedId,
  collectionSaveSessionVersion: getAuthSessionVersion(),
})

export const getCollectionFormState = (
  location: Pick<Location, 'pathname' | 'search' | 'state' | 'key'>,
) => ({
  collectionReturn: {
    key: location.key,
    pathname: location.pathname,
    search: location.search,
    state: location.state as unknown,
  },
})

export const getCollectionReturn = (state: unknown) => {
  const target = isRecord(state) ? state.collectionReturn : undefined
  if (
    !isRecord(target) ||
    typeof target.pathname !== 'string' ||
    !target.pathname.startsWith('/') ||
    target.pathname.startsWith('//') ||
    typeof target.search !== 'string'
  )
    return { pathname: ROUTES.saved, search: '', state: null, key: null }
  return {
    key: typeof target.key === 'string' ? target.key : null,
    pathname: target.pathname,
    search: target.search,
    state: target.state,
  }
}

export const getCollectionSaveRestaurantId = (state: unknown) =>
  isRecord(state) &&
  (state.collectionSaveSessionVersion === undefined ||
    state.collectionSaveSessionVersion === getAuthSessionVersion()) &&
  typeof state.collectionSaveRestaurantId === 'string'
    ? state.collectionSaveRestaurantId
    : null

export const getCollectionSaveSelectedId = (state: unknown) =>
  isRecord(state) && typeof state.collectionSaveSelectedId === 'string'
    ? state.collectionSaveSelectedId
    : null

export const getCollectionSaveChanges = (state: unknown) => {
  const restored =
    isRecord(state) && getCollectionSaveSelectedId(state)
      ? state.collectionSaveChanges
      : null
  const changes: Record<string, boolean> = {}
  if (!isRecord(restored)) return changes
  for (const [id, saved] of Object.entries(restored)) {
    if (isValidCollectionId(Number(id)) && typeof saved === 'boolean')
      changes[id] = saved
  }
  return changes
}

export const getCollectionManagementState = (
  state: unknown,
  action: CollectionManagementAction | null,
) => ({
  ...(isRecord(state) ? state : {}),
  collectionManagement: action,
})

export const getCollectionManagementAction = (
  state: unknown,
): CollectionManagementAction | null => {
  const action = isRecord(state) ? state.collectionManagement : undefined
  if (
    !isRecord(action) ||
    typeof action.collectionId !== 'string' ||
    !['edit', 'move', 'remove', 'delete', 'share'].includes(
      String(action.type),
    ) ||
    (action.restaurantIds !== undefined &&
      (!Array.isArray(action.restaurantIds) ||
        !action.restaurantIds.every(
          (id: unknown) => typeof id === 'string',
        ))) ||
    (action.dialog !== undefined &&
      action.dialog !== 'move' &&
      action.dialog !== 'remove')
  )
    return null
  return action as CollectionManagementAction
}

export const getCollectionEditorReturnKey = (state: unknown) =>
  isRecord(state) && typeof state.collectionEditorReturnKey === 'string'
    ? state.collectionEditorReturnKey
    : null
