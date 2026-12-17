import { Button } from '@hashi/hds-ui'

import { BottomNavigationLayout } from '@/app/layout/BottomNavigationLayout'
import emptyImage from '@/shared/assets/images/empty.webp'

export const ReservationAlternativesExpired = ({
  onBrowse,
}: {
  onBrowse: () => void
}) => (
  <BottomNavigationLayout>
    <section className="app-mobile-bottom-nav-content flex flex-col items-center justify-center px-5 pt-20 text-center">
      <img
        alt=""
        aria-hidden="true"
        className="mb-6 h-19 w-25.25 shrink-0"
        src={emptyImage}
      />
      <h1 className="typo-sub-header-1 text-cool-gray-900">
        선택 시간이 지났어요.
      </h1>
      <p className="typo-body-8 text-cool-gray-500 mt-2">
        24시간 안에 대안을 선택하지 않아
        <br />
        예약 요청이 자동으로 취소되었어요.
      </p>
      <Button
        className="bg-cool-gray-900 mt-7 w-46.25 shrink-0"
        onClick={onBrowse}
        size="lg"
        type="button"
      >
        다른 식당 둘러보기
      </Button>
    </section>
  </BottomNavigationLayout>
)
