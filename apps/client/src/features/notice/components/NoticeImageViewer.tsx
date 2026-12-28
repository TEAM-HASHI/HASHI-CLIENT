import { CancelIcon } from '@hashi/hds-icons'
import { Carousel, Dialog, IconButton } from '@hashi/hds-ui'
import { useState } from 'react'

import type { NoticeImage } from '@/features/notice/types'
import { NoticeZoomImage } from '@/features/notice/components/NoticeZoomImage'

interface NoticeImageViewerProps {
  images: NoticeImage[]
  initialIndex: number
  title: string
  onClose: () => void
}

export const NoticeImageViewer = ({
  images,
  initialIndex,
  title,
  onClose,
}: NoticeImageViewerProps) => {
  const [currentIndex, setCurrentIndex] = useState(initialIndex)

  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <Dialog.Content
        aria-label="공지 이미지 크게 보기"
        className="bg-cool-gray-900 z-modal fixed inset-0 m-0 h-dvh w-full max-w-none overflow-hidden rounded-none p-0"
      >
        <Dialog.Title className="sr-only">공지 이미지 크게 보기</Dialog.Title>
        <IconButton
          aria-label="공지 이미지 크게 보기 닫기"
          className="text-primary-100 z-raised absolute top-[78px] right-5 size-6"
          onClick={onClose}
          size="xs"
        >
          <CancelIcon className="size-6" />
        </IconButton>

        <Carousel.Root
          aria-label="공지 첨부 이미지 목록"
          className="absolute inset-0"
          index={currentIndex}
          onIndexChange={setCurrentIndex}
        >
          <Carousel.Viewport className="absolute top-[139px] bottom-[139px] overflow-y-hidden">
            <Carousel.Track>
              {images.map((image, index) => (
                <Carousel.Item key={`${image.url}-${index}`}>
                  <NoticeZoomImage
                    key={`${image.url}-${currentIndex}`}
                    alt={`${title} 첨부 이미지 ${index + 1}`}
                    src={image.url}
                  />
                </Carousel.Item>
              ))}
            </Carousel.Track>
          </Carousel.Viewport>
          <Carousel.Indicator
            activeDotClassName="bg-cool-gray-200 h-1 w-3"
            className="bottom-10 gap-[5px]"
            dotClassName="bg-cool-gray-200 size-1"
          />
        </Carousel.Root>
      </Dialog.Content>
    </Dialog.Root>
  )
}
