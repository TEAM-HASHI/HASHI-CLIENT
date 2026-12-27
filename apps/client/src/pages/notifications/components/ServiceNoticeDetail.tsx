import { useState } from 'react'

import { NoticeAttachmentImage } from '@/features/notice/components/NoticeAttachmentImage'
import { NoticeContent } from '@/features/notice/components/NoticeContent'
import { NoticeDetailHeading } from '@/features/notice/components/NoticeDetailHeading'
import { NoticeImageViewer } from '@/features/notice/components/NoticeImageViewer'
import type { ServiceNotice } from '@/pages/notifications/types'

interface ServiceNoticeDetailProps {
  notice: ServiceNotice
  onInternalNavigate?: () => void
}

export const ServiceNoticeDetail = ({
  notice,
  onInternalNavigate,
}: ServiceNoticeDetailProps) => {
  const [viewerIndex, setViewerIndex] = useState<number | null>(null)

  return (
    <article className="px-5 pb-10">
      <NoticeDetailHeading
        displayDate={notice.displayDate}
        title={notice.title}
      />
      <NoticeContent
        body={notice.body}
        onInternalNavigate={onInternalNavigate}
      />
      <ul className="mt-5 flex flex-col gap-2">
        {notice.images.map((image, index) => (
          <li key={`${image.url}-${index}`}>
            <button
              aria-label={`첨부 이미지 ${index + 1} 크게 보기`}
              className="block w-full overflow-hidden"
              onClick={() => setViewerIndex(index)}
              style={{ aspectRatio: `${image.width} / ${image.height}` }}
              type="button"
            >
              <NoticeAttachmentImage
                alt={`${notice.title} 첨부 이미지 ${index + 1}`}
                className="object-cover"
                src={image.url}
              />
            </button>
          </li>
        ))}
      </ul>
      {viewerIndex !== null ? (
        <NoticeImageViewer
          images={notice.images}
          initialIndex={viewerIndex}
          onClose={() => setViewerIndex(null)}
          title={notice.title}
        />
      ) : null}
    </article>
  )
}
