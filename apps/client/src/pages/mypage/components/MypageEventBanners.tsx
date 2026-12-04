import { Carousel } from '@hashi/hds-ui'

import eventPoints from '@/shared/assets/images/mypage/event-points.svg'
import { cn } from '@/shared/utils'

const EVENTS = [
  {
    id: 'invite',
    title: '친구 초대하고',
    reward: '4000 포인트 받기',
    className: 'bg-primary-100',
  },
  {
    id: 'hashi-pick',
    title: 'Hashi Pick 예약시',
    reward: '2000 포인트 지급',
    className: 'bg-[#e3e183]',
  },
] as const

export const MypageEventBanners = () => (
  <Carousel.Root
    aria-label="이벤트 안내"
    className="mb-10 flex flex-col items-center gap-2.5"
  >
    <Carousel.Viewport>
      <Carousel.Track>
        {EVENTS.map((event) => (
          <Carousel.Item className="flex h-auto" key={event.id}>
            <div
              className={cn(
                'flex min-h-15.75 w-full items-center justify-between gap-3 rounded-[5px] px-4 py-3',
                event.className,
              )}
            >
              <div className="min-w-0">
                <p className="typo-caption-1 text-cool-gray-500 mb-1">
                  [EVENT]
                </p>
                <p className="typo-body-4 text-cool-gray-900">
                  {event.title}{' '}
                  <span className="text-primary-400 font-semibold">
                    {event.reward}
                  </span>
                </p>
              </div>
              <img alt="" className="shrink-0" src={eventPoints} />
            </div>
          </Carousel.Item>
        ))}
      </Carousel.Track>
    </Carousel.Viewport>
    <Carousel.Indicator
      placement="inline"
      dotClassName="size-1.5 bg-warm-gray-100"
      activeDotClassName="w-1.5 bg-warm-gray-300"
    />
  </Carousel.Root>
)
