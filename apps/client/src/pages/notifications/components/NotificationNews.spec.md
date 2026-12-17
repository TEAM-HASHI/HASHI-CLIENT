# 소식 알림 패널 — HASHI-260 / HASHI-301

## Purpose / Sources

예약·리뷰·포인트 알림 15종의 표시와 선택 이벤트를 제공한다.
HASHI-PLAN 8dd94df NOTIFICATION_NEWS.md 및 Figma UHaom01PvoRx2wRCYa1kS1: 목록11954:53234, 읽음12109:79738, 빈 상태11954:53444, 비회원12115:10240, 최초 오류12115:65182, 추가 오류12115:65268, 대안 식당 실패12782:48653.

## Public API / ownership

`NotificationNewsPanel({ state, now, onSelect, isSelecting, onLogin, onRetry, onLoadMore })`.

- 상태는 guest/loading/error/success로 분리한다. success는 notifications/hasNextPage/isFetchingNextPage/isFetchNextPageError와 선택적인 isFetching을 받는다. isFetching은 배경 조회도 포함해 하단 감지를 중지한다.
- 호출부가 최신 조회 상태·epoch milliseconds인 now·정상화된 ISO createdAt을 주입한다. 서버 DTO를 임의로 정의하지 않는다.
- 조회만으로 읽음 처리하지 않는다. 읽은 항목도 선택 가능하며 onSelect에 표시 모델 하나를 전달한다. 목적지와 읽음 저장은 호출부가 서버 상태로 결정한다. isSelecting 동안 모든 행을 비활성화한다.
- 취소 알림 3종과 현재 상태가 CANCELED인 기존 예약 알림은 `/my-reservations?status=CANCELED`로 이동한다. 예약 실패 2종과 포인트 반환은 각 목적지 기준을 따른다.
- 포인트 반환과 지급은 `/mypage`로 이동한다. 현금 환불은 연결된 예약의 현재 상태에 따라 예약 상세 또는 취소 목록으로 이동한다. 입금 안내와 리뷰 알림도 현재 취소 상태를 우선 확인한다.
- 일반 예약 실패의 본문은 추천 식당 유무와 무관하게 `다른 시간으로 다시 요청하거나 추천 식당을 확인해 보세요.`이며 대안 화면으로 이동한다. 대안 식당 예약 실패는 별도 표시 종류 `alternativeReservationUnavailable`로 구분하고 기존 CalendarCancelIcon과 `/reservations/:reservationId/failure` 목적지를 사용한다. 서버의 ALTERNATIVE_RESERVATION_FAILED만 이 전용 실패 결과 경로로 연결하며 일반 예약 진행 불가의 대안 안내와 구분한다.
- 목록 순서와 발송 당시 문구는 입력 모델을 따른다. 추가/배경 조회 오류는 onRetry로 위임해 호출부가 적절한 요청을 재시도한다. 10개 조회와 목록/탭 복귀 상태는 페이지 호출부가 소유한다.
- 추가 조회 중에는 오류 재시도 및 수동 추가 조회 버튼을 숨긴다. onLoadMore 호출부는 중복 요청을 차단한다.

## Layout / assets

공통 헤더·탭·오류는 features/notification을 재사용한다. 패널은 하단 내비게이션을 포함하지 않는다.
좌우20px·아이콘34px·간격12px·최소104px 행. 제목 한 줄 말줄임, 본문 줄바꿈, 날짜 열 고정. 읽음과 발송 시각을 접근 가능한 이름/설명으로 전달한다. 읽음은 Figma `12109:79738`에 따라 34px 원형 배경을 유지하고 내부 그림에만 opacity 30%를 적용한다. grayscale은 적용하지 않는다.
기존 CalendarIcon·MoneyIcon·MoneySmallIcon·empty.webp·KakaoStartButton을 재사용한다. 새 순수 그림은 HDS의 rawIcons → SVGR 생성 컴포넌트 → public export 경로를 따른다. 알림 종류별 선택과 읽음 스타일은 NewsNotificationIcon에 유지하고 HDS는 알림 타입·라우트·데이터에 의존하지 않는다. PNG 아이콘·SVG img·별도 자산 README는 추가하지 않는다.

Figma 원본: calendar-new 11954:53282, calendar-pending 11954:53273, calendar-check 12105:53127, warning-outline 11954:53300, clock-line 11954:53291, calendar-cancel 11954:53404, checklist 11954:53248, checklist-success 11954:53249, paper-plane 11954:53458. 24px 아이콘 슬롯과 리뷰/포인트 20px 그림의 우측 정렬, 빈 상태는 `11954:53444`의 PaperPlaneIcon 133×120, 탭 아래 144px·제목 간격 6px·본문 간격 12px와 14px regular 본문을 유지한다. 입금 2종은 MoneySmallIcon의 원본 16×16 viewBox를 유지하고 16px 그림을 24px 슬롯 중앙에 배치한다. viewBox를 24×24로 덮어쓰지 않는다. 임박 색상만 호출부에서 지정한다. 리뷰·포인트 그림의 우측 정렬은 유지한다.
Figma 회색 텍스트 대비 개선은 디자인 후속 검토 사항이다.

## Integration

NotificationsPage가 유일한 route 진입점이며 useNotificationNews가 실제 API·선택·복원 페이지 수를 조립한다. feature/notification은 목록·미읽음·읽음 서버 상태와 세션별 캐시를 공유한다. 패널은 API나 최신 예약/리뷰 상태를 조회하지 않는다.

입금 안내는 `/reservations/:reservationId/payment`의 전용 ReservationPaymentInfoPage로 이동한다. 이전 ComingSoon 임시 라우트는 같은 주소를 가로채지 않도록 제거한다. 대안 추천 route가 없는 동안 `/coming-soon`을 사용한다. RN 등록·권한·푸시 이동과 Apple 로그인은 별도 작업이다. runtime preview 파라미터와 소식 fixture를 제거하며 테스트는 API 모듈을 모킹한다. 공통 헤더·탭·자산·읽음 스타일은 유지한다.

## Verification

컴포넌트 테스트: 조회만으로 선택하지 않음, 읽은 항목 재선택, guest/loading/error/empty, 첫/추가 오류 재시도 위임, pending 중복 요청 차단, 본문/시간 접근성, 수동 추가 조회의 새 항목 포커스와 자동 추가 시 포커스 유지. 페이지/API 회귀는 Notifications.spec.md를 따른다.
