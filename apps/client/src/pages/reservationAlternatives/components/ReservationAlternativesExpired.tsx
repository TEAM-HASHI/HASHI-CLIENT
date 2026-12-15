import { Button } from '@hashi/hds-ui'

import { BottomNavigationLayout } from '@/app/layout/BottomNavigationLayout'
import emptyImage from '@/shared/assets/images/empty.webp'

export const ReservationAlternativesExpired = ({
  onBrowse,
}: {
  onBrowse: () => void
}) => (
  <BottomNavigationLayout>
    <section className="app-mobile-bottom-nav-content flex flex-col items-center justify-center px-5 text-center">
      <img
        alt=""
        aria-hidden="true"
        className="mb-3 h-19 w-25.25"
        src={emptyImage}
      />
      <h1 className="typo-header-3 text-cool-gray-900">
        선택 시간이 지났어요.
      </h1>
      <p className="typo-body-5 text-cool-gray-500 mt-2">
        24시간 안에 대안을 선택하지 않아
        <br />
        예약 요청이 자동으로 취소되었어요.
      </p>
      <Button
        className="mt-5 w-46.25"
        onClick={onBrowse}
        size="lg"
        type="button"
      >
        다른 식당 둘러보기
      </Button>
    </section>
  </BottomNavigationLayout>
)
