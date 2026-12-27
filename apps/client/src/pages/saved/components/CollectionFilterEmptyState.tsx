import { LoadErrorIcon } from '@hashi/hds-icons'
import {
  COLLECTION_CATEGORY_OPTIONS,
  type RestaurantCategory,
} from '@/features/collection/types'

export const CollectionFilterEmptyState = ({
  category,
}: {
  category: RestaurantCategory
}) => {
  const label = COLLECTION_CATEGORY_OPTIONS.find(
    (option) => option.value === category,
  )?.label

  return (
    <div
      role="status"
      className="flex flex-1 flex-col items-center justify-center gap-4 px-5 py-4 text-center"
    >
      <LoadErrorIcon
        aria-hidden="true"
        className="text-warm-gray-300 h-auto w-12 shrink-0"
      />
      <p className="typo-caption-1 text-warm-gray-300">
        아직 이 컬렉션에 저장된 {label}
        {category === 'cafe' ? '가' : '이'} 없어요
      </p>
    </div>
  )
}
