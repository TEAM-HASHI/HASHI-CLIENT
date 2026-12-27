# Page Spec: `ReservationDetailPage`

## Purpose

- 사용자가 예약 상세 상태와 접수 정보를 확인할 수 있는 페이지입니다.
- 예약 진행 단계, 예약 접수 정보, 예약 안내 문구, 하단 액션을 한 화면에서 제공합니다.
- `reservationId` route param을 기반으로 예약 상세 API를 조회해 화면 데이터를 구성합니다.

## HASHI-307 예약 실패 결과

- [handoff (2차) 예약 실패 결과](https://www.figma.com/design/UHaom01PvoRx2wRCYa1kS1/Hashi.kr?node-id=13086-33061&m=dev) 기준. 로그인 전용 경로 `/reservations/:reservationId/failure`에서는 예약 상세 API가 `FAILED`를 응답할 때만 결과를 표시한다. 대안 식당까지 거절됐다는 알림만 이 경로로 이동하며, 기본 상세나 일반 대안 안내의 경로는 변경하지 않는다.
- 기존 `GET /api/v1/reservations/{reservationId}`와 상세 query를 재사용한다. 식당명·사진·지역·음식 종류·방문 일시·인원에는 응답을 사용하며, 이전 API의 누락된 지역·음식 종류는 숨긴다. 문의하기는 기존 채널, 다른 식당 찾아보기는 홈, 뒤로가기는 소식 알림으로 연결한다.
- 취소·권한 없음·예약 없음 처리와 일반 대안 알림 흐름은 유지한다. 테스트는 알림 진입 표시, 실제 응답 데이터, 홈 이동·문의·뒤로가기와 기존 취소 차단을 확인한다.

## Route

- HASHI-266: `location.state.fromNotifications === true`로 진입한 경우 뒤로가기는 `navigate(-1)`로 알림 목록에 복귀한다. 기존 예약 목록/예약 요청 진입 정책과 auth guard는 유지한다.

- path: `/reservations/:reservationId`
- path constant:
  - `ROUTES.reservationDetail`
- route owner:
  - `apps/client/src/app/router/routes.ts`
- layout:
  - `RootLayout`
  - bottom navigation layout 없음
- access type:
  - `authOnly`
- guard:
  - `AuthOnlyRoute`
- lazy loading:
  - `lazyPages.reservationDetail`
- bottom navigation:
  - no
- redirect:
  - unauthenticated: `/login-required`
  - authenticated guest: none
- auth status:
  - uses `useAuthStatus`: route guard에서 처리

## Location

- page path:
  - `apps/client/src/pages/reservationDetail/ReservationDetailPage.tsx`
- spec path:
  - `apps/client/src/pages/reservationDetail/ReservationDetailPage.spec.md`
- route registration:
  - `apps/client/src/app/router/path.ts`
  - `apps/client/src/app/router/lazy.ts`
  - `apps/client/src/app/router/routes.ts`

## Requirements

- [ ] 상단 Header는 스크롤해도 유지됩니다.
- [ ] Header의 뒤로가기 버튼은 이전 예약 목록으로 이동합니다.
- [ ] 기존 예약 요청 진입 state가 있는 경우 뒤로가기 버튼은 진행 중 예약 목록으로 이동하며 예약 요청 화면으로 돌아가지 않습니다.
- [ ] 상세 조회 중에는 Header와 예약 상세 구조의 skeleton을 표시합니다.
- [ ] 예약 신청일과 식당 요약 정보를 표시합니다.
- [ ] 예약 진행 상태는 `completed`, `current`, `pending` 상태를 구분해서 표시합니다.
- [ ] 예약 접수 정보 카드는 예약자, 인원, 식당 주소, 식당 방문 일정, 수수료를 표시합니다. 수수료는 예약 상세 응답의 `amount` 값을 사용합니다.
- [ ] 예약 안내 문구는 입금 안내, 입금 확인, 예약 확정 순서를 표시합니다. 기한 내 미입금은 입금 내역 확인 후 취소될 수 있음을 안내합니다.
- [ ] 하단 액션 영역은 스크롤해도 유지됩니다.
- [ ] 진행 중·방문 예정 예약에는 `예약 취소하기`, `문의하기` 버튼을 표시합니다. 방문 완료 예약에는 `문의하기`만 표시합니다.
- [ ] `문의하기` 버튼은 Hashi 공식 카카오톡 채널을 새 창으로 엽니다.
- [ ] 식당 이미지가 없으면 HDS `ImageFallback`을 사용합니다.
- [ ] fixed Header와 fixed ActionBar는 z-index 토큰을 사용합니다.
- [ ] 취소된 예약(`reservationStatus: CANCELED`)은 URL 직접 접근으로도 상세 화면을 표시하지 않고 `NotFoundPage`를 표시합니다.
- [ ] 예약 취소 요청 중에는 취소 확인 버튼과 닫기 버튼을 비활성화해 중복 요청과 중간 닫기를 방지합니다.
- [ ] `createReservationDetailViewModel`과 UI 컴포넌트가 공유하는 화면 데이터 타입은 page-local `types.ts`에서 관리하며, util은 `components/`를 import하지 않습니다.

## Data Dependencies

### Query

- query:
  - `GET /api/v1/reservations/{reservationId}`
- enabled condition:
  - `reservationId` route param이 양의 정수로 파싱될 때 API query를 활성화합니다.
- request params:
  - `reservationId`
- loading state:
  - `ReservationDetailSkeleton`
- error state:
  - 공통 query error policy를 따릅니다.
  - 예약 상세 API가 403 또는 404를 응답하면 `NotFoundPage`를 표시합니다.
  - 예약 상세 API가 `reservationStatus: CANCELED` 데이터를 응답하면 `NotFoundPage`를 표시합니다.
- empty state:
  - 응답 `data`가 없으면 API 계약 오류로 처리합니다.
- refetch condition:
  - React Query 기본 정책을 따릅니다.

### Mutation

- mutation:
  - `POST /api/v1/reservations/{reservationId}/cancel`
- request data:
  - 예약 취소: `reservationId`
- submit enabled condition:
  - `reservationId`가 양의 정수로 파싱되고 예약 상태가 `REQUESTED`, `CONTACTING`, `CONFIRMED` 중 하나일 때만 예약 취소 API를 호출합니다.
  - 예약 취소 요청 중에는 취소 확인 버튼과 닫기 버튼을 비활성화합니다.
  - 예약 취소 요청 중 닫힘 요청이 발생해도 모달을 유지합니다.
- success handling:
  - 예약 취소 성공 toast를 표시합니다.
  - toast 문구는 예약 취소 API 성공 응답의 `message`를 사용합니다.
  - 예약 취소 확인 후 예약 정보 페이지의 예약 취소 상태(`/my-reservations?status=CANCELED`)로 이동합니다.
- failure handling:
  - 공통 mutation error handler를 통해 실패 toast를 표시합니다.
  - 예약 정보 페이지로 이동하지 않습니다.

## User Flow

1. 사용자가 예약 정보 페이지 또는 관련 진입점에서 예약 상세 페이지로 이동합니다.
2. 라우터가 `/reservations/:reservationId` route를 매칭합니다.
3. 비회원이면 `AuthOnlyRoute`에 의해 `/login-required`로 이동합니다.
4. 회원이면 예약 상세 페이지를 렌더링합니다.
5. 사용자는 예약 진행 상태, 예약 접수 정보, 안내 문구를 확인합니다.
6. 사용자가 뒤로가기 버튼을 누르면 진입했던 예약 목록으로 돌아갑니다. 기존 예약 요청 진입 state가 있는 경우에는 예약 요청 화면 대신 진행 중 예약 목록으로 이동합니다.
7. 사용자가 예약 취소 버튼을 누르면 예약 취소 확인 모달이 열립니다.
8. 사용자가 모달에서 `예약 취소하기`를 누르면 예약 취소 API를 호출합니다.
9. 예약 취소에 성공하면 서버 응답 `message`로 성공 toast를 표시하고 예약 정보 페이지의 예약 취소 상태로 이동합니다.
10. 예약 취소에 실패하면 실패 toast를 표시하고 현재 페이지에 머무릅니다.
11. 사용자가 문의하기 버튼을 누르면 Hashi 공식 카카오톡 채널을 새 창으로 엽니다.

## State

- local state:
  - `isCancelDialogOpen`
- form state:
  - 없음
- URL state:
  - `reservationId`
  - API 요청 path parameter로 사용합니다.
- server state:
  - 예약 상세 API 응답
- derived state:
  - 예약 진행 단계별 상태 스타일
  - `AWAITING_PAYMENT`는 가운데 단계를 `입금 대기 중`으로 표시하고, 기존 예약 취소 동작을 제공합니다. 입금 안내 진입은 소식 알림·푸시의 기존 규칙을 따릅니다.
  - 예약 접수 정보 카드 item 배열
  - `completed` 단계는 검정 ring dot으로 표시합니다.
  - `completed` 단계의 제목과 설명은 current 단계와 같은 색으로 표시하고, 오른쪽 날짜는 `cool-gray-600`으로 표시합니다.
  - `예약 접수` 단계의 오른쪽 날짜는 시간 없이 월/일만 표시합니다.
  - `current` 단계는 `primary-400` ring dot으로 표시합니다.
  - `식당 컨택 중` 단계가 current이면 current dot에 `animate-reservation-progress-dot` 모션을 적용합니다.
  - `pending` 단계는 회색 fill dot으로 표시합니다.
  - `예약 확정` 단계는 pending/current이면 `식당 확인 후 예약 결과를 알려드릴게요`, completed이면 `예약이 성공적으로 확정되었어요`를 표시합니다.
  - `식당 컨택 중` 단계가 current이면 `예약 접수`과의 연결선만 검정에서 `primary-400`으로 이어지는 gradient를 적용합니다.
  - 연결된 두 단계가 모두 completed이면 연결선을 검정 실선으로 표시합니다.
  - `reservationStatus`가 `CANCELED`이면 상세 표시 대상에서 제외합니다.

## Validation

- route param:
  - `reservationId`
  - 양의 정수로 파싱되는 경우에만 예약 상세 query를 활성화합니다.
- submit enabled condition:
  - 현재 없음

## Route Param Policy

- `reservationId`는 예약 상세 조회를 위한 필수 route param입니다.
- `reservationId`를 예약 상세 조회 API의 request param으로 사용합니다.
- `reservationId`가 없거나 양의 정수가 아니면 예약 상세 query를 실행하지 않고 `NotFoundPage`를 표시합니다.
- `reservationId`는 형식 검증을 먼저 수행하고, 실제 존재 여부와 접근 권한은 서버 응답을 기준으로 처리합니다.
- 서버에서 예약 없음(404) 또는 권한 없음(403) 응답을 내려주면 `NotFoundPage`를 표시합니다.
- 서버에서 취소된 예약(`reservationStatus: CANCELED`)을 정상 응답하더라도 상세 화면 대신 `NotFoundPage`를 표시합니다.

## UI Structure

```text
ReservationDetailPage
  Header
    BackAction
    Title
  ReservationDetailSkeleton (조회 중)
  ReservationProgressSection
    ReservationRestaurantSummary
    ProgressSteps
  ReservationReceiptInfoCard
  ReservationNoticeSection
  ReservationDetailActionBar
    CancelButton
    ContactButton
  ReservationCancelDialog
```

## Component Mapping

- HDS component:
  - `Header`
  - `IconButton`
  - `Button`
  - `ImageFallback`
- feature component:
  - `ReservationCancelDialog`
- app shared component:
  - `BottomActionBar`
- page-local component:
  - `ReservationProgressSection`
  - `ReservationRestaurantSummary`
  - `ReservationReceiptInfoCard`
  - `ReservationNoticeSection`
  - `ReservationDetailActionBar`
  - `ReservationDetailSkeleton`
- page-local hook:
  - `useReservationDetailPage`
  - `useReservationDetailCancellation`
- feature query:
  - `features/reservation/useReservationDetailQuery`
- feature api:
  - `features/reservation/getReservationDetail`
- feature hook:
  - `features/reservation/useCancelReservationMutation`
- feature api:
  - `features/reservation/cancelReservation`
- feature util:
  - `features/reservation/formatReservationDate`
  - `features/reservation/formatReservationDateTime`
  - `features/reservation/formatReservationGuestSummary`
  - `features/reservation/formatReservationMonthDay`
  - `features/reservation/createReservationReceiptInfoItems`
  - `features/reservation/parseReservationId`
- page-local util:
  - `createReservationDetailViewModel`
  - `reservationDetailPolicy`
- page-local type:
  - `ReservationProgressStatus`
  - `ReservationProgressStep`
  - `ReservationReceiptInfoItem`
- page-local constants:
  - `reservationNotices`
- icon:
  - `BackIcon`

## Error Handling

- API error:
  - 공통 query error policy를 따릅니다.
- validation error:
  - 현재 없음
- exceptional case:
  - `reservationId`가 없거나 유효하지 않은 경우 query를 실행하지 않고 `NotFoundPage`를 표시합니다.
  - 취소된 예약은 URL 직접 접근으로도 상세 화면을 표시하지 않고 `NotFoundPage`를 표시합니다.
- user-facing message:
  - 공통 error presentation을 따릅니다.
- retry or fallback:
  - 공통 query retry policy를 따릅니다.

## Navigation

- entry:
  - 예약 정보 페이지의 상세보기 액션
  - 예약 목록 진입점: `{ fromReservationList: true }` route state를 전달합니다.
  - 기존 `{ fromReservationRequest: true }` route state 진입은 호환을 위해 유지합니다. 새 예약 생성은 완료 화면으로 이동하고, 완료 확인 후에는 홈으로 이동합니다.
  - 예약 관련 진입점
- external links:
  - 문의하기: `HASHI_KAKAO_CHANNEL_URL`
- route params:
  - `reservationId`
- search params:
  - 없음
- success redirect:
  - 없음
- failure redirect:
  - 비회원 접근 시 `/login-required`
- back behavior:
  - 예약 목록에서 진입했으면 바로 이전 목록 이력으로 돌아가 선택했던 상태 필터를 유지합니다.
  - 직접 링크 등 진입 상태가 없으면 기본 진행 중 예약 목록으로 `replace` 이동합니다.
  - 기존 예약 요청 진입 state가 있으면 진행 중 예약 목록으로 `replace` 이동합니다.
- auth redirect:
  - `AuthOnlyRoute`가 처리

## Styling

- Tailwind layout:
  - 모바일 단일 컬럼 레이아웃
  - 본문 좌우 padding은 페이지 레벨에서 관리
- responsive:
  - 앱 모바일 프레임 기준을 따릅니다.
- fixed area:
  - Header: `app-mobile-fixed-top`
  - ActionBar: `app-mobile-fixed-bottom`
  - fixed 영역은 z-index 토큰을 사용합니다.
- scroll area:
  - Header와 ActionBar를 제외한 본문 영역이 스크롤됩니다.
  - fixed Header와 ActionBar에 가려지지 않도록 본문 상단/하단 여백을 둡니다.
- empty/loading/error layout:
  - loading: `ReservationDetailSkeleton`
  - not found: `NotFoundPage`
  - error: 공통 query error policy

## Verification

- [x] HASHI-319: `e2e/reservation-failure-expiry.spec.ts`에서 Chromium 320·393·430×852px의 실패 화면·실패 식당 정보·문의하기 노출과 `다른 식당 찾아보기` → 실제 홈 route 이동을 확인합니다(API 응답 모킹).
- [ ] `pnpm --filter @hashi/client typecheck`
- [ ] `pnpm --filter @hashi/client lint`
- [ ] `/reservations/:reservationId` route 접근 확인
- [ ] 비회원 접근 시 `/login-required` redirect 확인
- [ ] Header fixed 동작 확인
- [ ] ActionBar fixed 동작 확인
- [ ] 예약 진행 상태별 UI 확인
- [ ] 식당 이미지 fallback 확인
- [ ] 뒤로가기 버튼 동작 확인
- [ ] 문의하기 버튼 클릭 시 Hashi 공식 카카오톡 채널 새 창 열림 확인
