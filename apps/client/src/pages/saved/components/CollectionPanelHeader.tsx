import { BackIcon, MenuIcon, SaveIcon, ShareIcon } from '@hashi/hds-icons'
import { Header, IconButton } from '@hashi/hds-ui'
import type { ReactNode } from 'react'

import { CollectionDropdown } from '@/pages/saved/components/CollectionDropdown'
import {
  COLLECTION_CATEGORY_OPTIONS,
  COLLECTION_SORT_OPTIONS,
} from '@/features/collection/types'
import type { CollectionViewState } from '@/features/collection/types'
import { normalizeCollectionDescription } from '@/pages/saved/utils/collectionDraft'

export const CollectionEditorHeader = ({
  title,
  onClose,
}: {
  title?: string
  onClose: () => void
}) => (
  <div className="relative shrink-0">
    <Header
      title={title}
      subtitle="편집하기"
      contentClassName="inset-x-22 [&>div:first-child]:typo-sub-header-2"
      leftAction={
        <IconButton size="xs" aria-label="편집 종료" onClick={onClose}>
          <BackIcon className="size-6" />
        </IconButton>
      }
    />
    <div className="text-cool-gray-900 absolute top-7 right-5 flex items-center gap-3">
      <IconButton
        size="xs"
        aria-label="컬렉션 공유"
        className="disabled:opacity-100"
        disabled
      >
        <ShareIcon className="size-6" />
      </IconButton>
      <IconButton
        size="xs"
        aria-label="컬렉션 더보기"
        className="disabled:opacity-100"
        disabled
      >
        <MenuIcon className="size-4.5" />
      </IconButton>
    </div>
  </div>
)

type CollectionPanelHeaderProps = {
  collection: { name?: string; description?: string }
  restaurantCount?: number
  view: CollectionViewState
  onViewChange: (view: CollectionViewState) => void
  menu: 'sort' | 'category' | null
  onMenuChange: (menu: 'sort' | 'category' | null) => void
  actions?: ReactNode
}

export const CollectionPanelHeader = ({
  collection,
  restaurantCount,
  view,
  onViewChange,
  menu,
  onMenuChange,
  actions,
}: CollectionPanelHeaderProps) => (
  <>
    <div className="px-5 pt-1.5">
      <div className="flex items-start gap-3">
        <h2 className="typo-sub-header-1 text-primary-200 min-w-0 flex-1 leading-6.5 [overflow-wrap:anywhere] break-words">
          {collection.name}
        </h2>
        {actions ? (
          <div className="flex shrink-0 items-center gap-3">{actions}</div>
        ) : (
          <MenuIcon
            aria-hidden="true"
            className="text-warm-gray-300 mt-1 size-4.5 shrink-0"
          />
        )}
      </div>
      {collection.description && (
        <p className="typo-body-6 text-cool-gray-400 mt-2 leading-[1.36] [overflow-wrap:anywhere] break-words whitespace-pre-wrap">
          {normalizeCollectionDescription(collection.description)}
        </p>
      )}
    </div>
    <div className="flex items-center justify-between gap-2 px-5 py-4">
      <span className="typo-body-6 text-cool-gray-600 flex items-center gap-0.5">
        <SaveIcon aria-hidden="true" className="text-warm-gray-100 size-4" />
        {restaurantCount}
      </span>
      <div className="flex items-center gap-3.75">
        <CollectionDropdown
          label="정렬"
          options={COLLECTION_SORT_OPTIONS}
          value={view.sort}
          open={menu === 'sort'}
          onOpenChange={(open) => onMenuChange(open ? 'sort' : null)}
          onChange={(sort) => onViewChange({ ...view, sort })}
        />
        <CollectionDropdown
          label="분류"
          options={COLLECTION_CATEGORY_OPTIONS}
          value={view.category}
          open={menu === 'category'}
          onOpenChange={(open) => onMenuChange(open ? 'category' : null)}
          onChange={(category) => onViewChange({ ...view, category })}
        />
      </div>
    </div>
  </>
)
