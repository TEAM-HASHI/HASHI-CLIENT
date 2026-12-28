import { CancelIcon } from '@hashi/hds-icons'
import { Chip, IconButton } from '@hashi/hds-ui'

interface KeywordChipListProps {
  keywords: readonly string[]
  onKeywordSelect: (keyword: string) => void
  onKeywordRemove?: (keyword: string) => void
}

export const KeywordChipList = ({
  keywords,
  onKeywordSelect,
  onKeywordRemove,
}: KeywordChipListProps) => {
  if (keywords.length === 0) {
    return null
  }

  return (
    <div className="-mx-5 [scrollbar-width:none] overflow-x-auto pl-5 [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
      <ul className="flex w-max gap-2">
        {keywords.map((keyword) => (
          <li
            key={keyword}
            className={
              onKeywordRemove
                ? 'bg-warm-gray-50 hover:bg-warm-gray-100 active:bg-warm-gray-300 flex items-center rounded-full pr-3'
                : undefined
            }
          >
            <Chip
              className={
                onKeywordRemove
                  ? 'bg-transparent pr-0 hover:bg-transparent active:bg-transparent'
                  : undefined
              }
              onSelectedChange={() => {
                onKeywordSelect(keyword)
              }}
            >
              {keyword}
            </Chip>
            {onKeywordRemove && (
              <IconButton
                aria-label={`${keyword} 삭제`}
                className="text-cool-gray-900 ml-0.5 size-4 cursor-pointer"
                size="xs"
                onClick={() => onKeywordRemove(keyword)}
              >
                <CancelIcon className="size-4" />
              </IconButton>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
