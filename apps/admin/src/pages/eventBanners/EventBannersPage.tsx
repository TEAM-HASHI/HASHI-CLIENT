import { PlusIcon } from '@hashi/hds-icons'
import { Button } from '@hashi/hds-ui'
import { useState } from 'react'
import {
  BannerDrawer,
  EditBannerDrawer,
} from '@/pages/eventBanners/components/BannerDrawer'
import {
  useChangeEventBanner,
  useEventBanners,
} from '@/pages/eventBanners/useEventBanners'
import { AdminPagination } from '@/shared/components/AdminPagination'
import { AdminTable } from '@/shared/components/AdminTable'
import { PageHeader } from '@/shared/components/PageHeader'

const columns = [
  { key: 'image', label: '배너 이미지', className: 'w-60' },
  { key: 'link', label: '이동 주소' },
  { key: 'order', label: '노출 순서', className: 'w-40' },
  { key: 'controls', label: '관리', className: 'w-52' },
]

export const EventBannersPage = () => {
  const [page, setPage] = useState(0)
  const [editor, setEditor] = useState<number | null>()
  const query = useEventBanners(page)
  // 활성 배너는 항상 첫 페이지 맨 앞에 모여 있다.
  const first = useEventBanners(0)
  const change = useChangeEventBanner()
  const rows = query.data?.banners ?? []
  const active = (first.data?.banners ?? []).filter((b) => b.active)
  const busy = change.isPending || query.isFetching || first.isFetching
  const locked = busy || first.isError || !first.data
  const move = (id: number, delta: number) => {
    const ids = active.map((b) => b.bannerId)
    const index = ids.indexOf(id)
    const next = index + delta
    if (locked || index < 0 || next < 0 || next >= ids.length) return
    ids.splice(index, 1)
    ids.splice(next, 0, id)
    change.mutate({ kind: 'reorder', bannerIds: ids })
  }
  return (
    <>
      <PageHeader
        title="이벤트 배너"
        description="마이페이지에 표시할 이미지와 노출 순서를 관리합니다."
      >
        <Button
          size="sm"
          leftIcon={<PlusIcon className="size-4" />}
          disabled={busy}
          onClick={() => setEditor(null)}
        >
          배너 등록
        </Button>
      </PageHeader>
      <main className="space-y-4 px-5 py-5 lg:px-8">
        <div className="bg-primary-100/40 border-primary-100 space-y-1 rounded-lg border px-4 py-3">
          <h2 className="text-sm font-bold">
            노출 중 {first.data ? active.length : '–'} / 5
          </h2>
          <p className="text-cool-gray-600 text-xs">
            {active.length === 5
              ? '새 배너를 노출하려면 다른 배너를 먼저 내려주세요.'
              : active.length === 1
                ? '마지막 배너를 내리려면 다른 배너를 먼저 노출해주세요.'
                : '배너를 노출하면 마지막 순서에 추가됩니다.'}
          </p>
        </div>
        {change.error && (
          <p className="text-sm text-red-600" role="alert">
            {change.error.message}
          </p>
        )}
        <AdminTable
          columns={columns}
          tableClassName="w-full min-w-[820px]"
          isLoading={query.isPending || first.isPending}
          isError={query.isError || first.isError}
          onRetry={() => {
            void query.refetch()
            if (page !== 0) void first.refetch()
          }}
          isEmpty={!rows.length}
          emptyTitle="등록된 배너가 없습니다"
          emptyDescription="배너를 등록한 뒤 노출을 시작해주세요."
        >
          {rows.map((item) => {
            const id = item.bannerId
            const index = active.findIndex((b) => b.bannerId === id)
            const limit = item.active ? active.length <= 1 : active.length >= 5
            return (
              <tr className="border-cool-gray-100 text-sm" key={id}>
                <td className="px-3 py-4">
                  {item.imageUrl ? (
                    <img
                      className="max-h-20 w-full rounded-md object-contain"
                      alt={`배너 ${id}`}
                      src={item.imageUrl}
                    />
                  ) : (
                    '이미지 준비 중'
                  )}
                </td>
                <td className="px-3 py-4 break-all">
                  {item.linkUrl || '이동 없음'}
                </td>
                <td className="px-3 py-4">
                  {item.active ? (
                    <div className="flex items-center gap-2">
                      <span className="font-bold">{item.displayOrder}번째</span>
                      {[-1, 1].map((delta) => (
                        <button
                          key={delta}
                          className="border-cool-gray-100 size-8 rounded border disabled:opacity-30"
                          aria-label={`배너 ${id} ${delta < 0 ? '위로' : '아래로'}`}
                          disabled={
                            locked ||
                            index < 0 ||
                            index + delta < 0 ||
                            index + delta >= active.length
                          }
                          onClick={() => move(id, delta)}
                        >
                          {delta < 0 ? '↑' : '↓'}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <span className="text-cool-gray-500">비노출</span>
                  )}
                </td>
                <td className="px-3 py-4">
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="neutral"
                      disabled={busy}
                      onClick={() => setEditor(id)}
                    >
                      수정
                    </Button>
                    <Button
                      size="sm"
                      variant={item.active ? 'neutral' : 'primary'}
                      disabled={locked || limit}
                      onClick={() =>
                        change.mutate(
                          { kind: 'activation', id, active: !item.active },
                          { onSuccess: () => setPage(0) },
                        )
                      }
                    >
                      {item.active ? '노출 중단' : '노출 시작'}
                    </Button>
                  </div>
                </td>
              </tr>
            )
          })}
        </AdminTable>
        <AdminPagination
          currentPage={page}
          totalPages={query.data?.totalPages ?? 0}
          isDisabled={busy}
          onPageChange={setPage}
        />
      </main>
      {editor === null && (
        <BannerDrawer item={null} onClose={() => setEditor(undefined)} />
      )}
      {typeof editor === 'number' && (
        <EditBannerDrawer
          key={editor}
          id={editor}
          onClose={() => setEditor(undefined)}
        />
      )}
    </>
  )
}
