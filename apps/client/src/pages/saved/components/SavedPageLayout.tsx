import { BackIcon, PlusIcon } from '@hashi/hds-icons'
import { Header, IconButton } from '@hashi/hds-ui'
import type { ReactNode, Ref } from 'react'
import { useNativeChromeSlot } from '@/shared/navigation/useNativeChromeSlot'

const savedHeader = { kind: 'saved' } as const

const SavedTitleArea = ({
  native,
  children,
}: {
  native: boolean
  children: ReactNode
}) => {
  const { ref: headerRef, replaced } = useNativeChromeSlot<HTMLDivElement>(
    native ? savedHeader : null,
  )
  return (
    <div
      ref={headerRef}
      className="relative"
      style={replaced ? { visibility: 'hidden' } : undefined}
    >
      {children}
    </div>
  )
}

import { cn } from '@/shared/utils'

type SavedPageLayoutProps = {
  detail: boolean
  title?: string
  description?: string
  count?: number
  panelHeader?: ReactNode
  headerActions?: ReactNode
  filters?: ReactNode
  onBack: () => void
  backLabel?: string
  onCreate?: () => void
  scrollRef?: Ref<HTMLDivElement>
  scrollKey: string
  emptyState?: ReactNode
  children: ReactNode
  embedded?: boolean
}

export const SavedPageLayout = ({
  detail,
  title,
  description,
  count,
  panelHeader,
  headerActions,
  filters,
  onBack,
  backLabel = detail ? '컬렉션 목록으로 돌아가기' : undefined,
  onCreate,
  scrollRef,
  scrollKey,
  emptyState,
  children,
  embedded = false,
}: SavedPageLayoutProps) => (
  <div
    data-dropdown-boundary
    className={
      embedded
        ? 'flex h-full flex-col overflow-hidden bg-white'
        : 'flex h-[calc(100dvh-var(--app-mobile-bottom-nav-height))] flex-col overflow-hidden bg-white pt-[var(--safe-area-top,0px)]'
    }
  >
    <div
      data-testid="saved-fixed-header"
      className={cn(
        'relative z-10 shrink-0 bg-white',
        !embedded && 'app-mobile-compact-header',
      )}
    >
      {panelHeader ?? (
        <>
          {(!embedded || detail) && (
            <SavedTitleArea
              native={!embedded && !detail && !backLabel && !headerActions}
            >
              <Header
                title={
                  <h1 className="w-full truncate text-center" title={title}>
                    {detail ? title : '저장 컬렉션'}
                  </h1>
                }
                subtitle={detail ? '저장한 장소' : undefined}
                leftAction={
                  backLabel ? (
                    <IconButton
                      size="xs"
                      aria-label={backLabel}
                      onClick={onBack}
                    >
                      <BackIcon className="size-6" />
                    </IconButton>
                  ) : undefined
                }
                contentClassName={cn(
                  '[&>div:first-child]:w-full',
                  detail &&
                    'top-[calc(33px-var(--hds-header-top-trim,0px))] [&>div:first-child]:typo-sub-header-2 [&>div:first-child]:flex [&>div:first-child]:min-h-6 [&>div:first-child]:items-center',
                  headerActions ? 'inset-x-22' : 'inset-x-12',
                )}
              />
              {headerActions && (
                <div className="absolute top-[calc(33px-var(--hds-header-top-trim,0px))] right-5 flex items-center gap-1">
                  {headerActions}
                </div>
              )}
            </SavedTitleArea>
          )}
          <div
            className={
              embedded && !detail
                ? 'flex items-center justify-between gap-2 px-5 pt-2 pb-1'
                : 'flex h-11.5 items-center justify-between gap-2 px-5'
            }
          >
            <p
              className={`${embedded && !detail ? 'typo-body-3' : 'typo-body-5'} text-primary-200 shrink-0`}
            >
              {count !== undefined && (
                <>
                  {embedded && !detail ? '컬렉션 ' : '총 '}
                  {count}
                  {detail ? '곳' : '개'}
                </>
              )}
            </p>
            {filters}
          </div>
        </>
      )}
      {!detail && onCreate && (
        <div className="px-5">
          <button
            type="button"
            onClick={onCreate}
            className="border-warm-gray-50 flex w-full items-center gap-3 border-b py-4.5 text-left"
          >
            <span className="bg-primary-100 flex size-12.5 shrink-0 items-center justify-center rounded-[5px]">
              <PlusIcon
                aria-hidden="true"
                className="text-primary-200 size-8 shrink-0"
              />
            </span>
            <span className="typo-body-3 text-primary-200">
              새 컬렉션 만들기
            </span>
          </button>
        </div>
      )}
    </div>
    <section
      ref={scrollRef}
      key={scrollKey}
      aria-label={detail ? '저장 식당 목록' : '컬렉션 목록'}
      tabIndex={0}
      className={cn(
        'min-h-0 flex-1 overflow-y-auto overscroll-y-contain',
        !!emptyState && 'flex flex-col',
      )}
    >
      {!panelHeader && detail && description && (
        <p className="typo-body-6 text-cool-gray-400 px-5 pt-2 pb-2 leading-[1.36] [overflow-wrap:anywhere] break-words whitespace-pre-wrap">
          {description}
        </p>
      )}
      {emptyState}
      {children}
    </section>
  </div>
)
