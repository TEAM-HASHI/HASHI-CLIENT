# Page Spec: `ReservationAlternativesPage`

## Purpose

- 예약 실패 내용을 안내하고, 같은 식당에 다른 시간으로 재요청하거나 대안 식당을 확인하게 하는 페이지입니다.
- 실패 처리 후 24시간이 지났으면 같은 route에서 만료 안내를 표시합니다.
- 개발 서버 OpenAPI의 대안 조회·재요청 시작·제출 계약과 HASHI-PLAN `RESERVATION_ALTERNATIVES`를 따릅니다.

## Route

- path: `/reservations/:reservationId/alternatives`
- path constant:
  - `ROUTES.reservationAlternatives`, `getReservationAlternativesPath(reservationId)`
- route owner:
  - `apps/client/src/app/router/routes.ts`
- layout:
  - `RootLayout`
  - 만료 상태에서만 `BottomNavigationLayout` 사용
- access type:
  - `authOnly`
- guard:
  - `AuthOnlyRoute`
- lazy loading:
  - `lazyPages.reservationAlternatives`
- bottom navigation:
  - 만료 화면에 공통 하단 탭을 표시합니다. 내 예약 탭을 누르면 내 예약 목록으로 이동합니다. 대안 선택 중에는 탭을 숨깁니다.
- redirect:
  - unauthenticated: `/login-required`
  - invalid `reservationId`: `/` (replace)
- auth status:
  - uses `useAuthStatus`: route guard에서 처리

## Location

- page path:
  - `apps/client/src/pages/reservationAlternatives/ReservationAlternativesPage.tsx`
- spec path:
  - `apps/client/src/pages/reservationAlternatives/ReservationAlternativesPage.spec.md`
- route registration:
  - `apps/client/src/app/router/path.ts`
  - `apps/client/src/app/router/routePaths.ts`
  - `apps/client/src/app/router/lazy.ts`
  - `apps/client/src/app/router/routes.ts`

## Requirements

- [x] Header(뒤로가기, 제목 `예약 상세`)와 제목 `요청하신 시간은 / 예약 가능한 자리가 없어요`를 표시합니다.
- [x] 393px 화면에서 기본 실패 카드는 353×224px이며 내부 여백은 16px, 썸네일은 92px입니다. 긴 문구는 카드가 늘어나도록 합니다. 실패 카드에 `예약 실패` 배지, 식당 썸네일, 식당명, `11.12(목)·18:00·성인 2명` 형식의 요약을 표시합니다. 응답에 있는 지역과 카테고리를 함께 표시합니다.
- [x] `다른 시간으로 예약하기`는 `sameRestaurantAvailable`, `reservationType === 'STANDARD'`, `restaurantId !== null`을 모두 만족할 때만 표시합니다. 요청 중에는 비활성화합니다.
- [x] 대안 식당은 최대 3개이며 썸네일(`imageUrls[0]`), `지역 · 카테고리`, 이름, 평점(null이면 숨김), chevron을 표시합니다. 0개면 제목과 목록을 모두 숨깁니다.
- [x] `expired: true`이거나 재요청 시작이 410 `RESERVATION-013`이면(캐시도 `expired: true`로 갱신) 만료 화면(`선택 시간이 지났어요.`, 본문 2줄, `다른 식당 둘러보기` → 홈)을 표시합니다.
- [x] 재요청이 가능하면 카드 아래에 `원하는 시간을 선택해 예약을 다시 요청할 수 있어요.`를 안내합니다.

## Data Dependencies

### Query

- query: `GET /api/v1/reservations/{reservationId}/alternatives` (`useReservationAlternativesQuery`, suspense)
- enabled condition: 유효한 `reservationId`일 때만 내부 컴포넌트 렌더
- loading state: route/AsyncBoundary의 Suspense fallback
- error state: 404 또는 409 `RESERVATION-009`(실패 상태가 아님)는 query가 `null`로 resolve해 `NotFoundPage`를 표시하고, 그 외는 공통 AsyncBoundary로 throw
- empty state: 대안 식당 0개면 영역 숨김

### Mutation

- mutation: `POST /api/v1/reservations/{reservationId}/rebook/start` (body 없음, `useStartRebookMutation`)
- submit enabled condition: 요청 중이 아닐 때
- success handling:
  - `rebookedReservationId`가 있으면 `getReservationDetailPath`로 이동
  - 없으면 `getRestaurantReservationNewPath(restaurantId)`로 `state.reservationPrefill`(`ReservationFormPrefill`)과 함께 이동. 시간은 비우고 `rebook`에 `reservationId`, `rejectedTimes`, `rebookToken`(null이면 생략)을 담습니다.
- failure handling: 410 `RESERVATION-013`은 만료 화면 전환(토스트 없음), 그 외는 `getErrorPresentation` 메시지 토스트 1회. 훅에서 `onError`를 지정해 전역 mutation 토스트와 중복되지 않게 합니다.

## User Flow

1. 알림/푸시로 진입하면 대안 조회 결과를 받습니다.
2. 이미 재요청했다면 만료보다 새 예약 상세 이동을 우선합니다. 그 외에는 만료면 만료 화면, 아니면 실패 카드와 대안 식당을 표시합니다.
3. `다른 시간으로 예약하기` → 시작 API → 예약하기 화면(시간 미선택)으로 이동합니다.
4. 대안 식당 선택 → 식당 상세로 이동하며 실패 예약의 날짜·시간·인원을 `reservationPrefill`로 전달합니다.

## State

- local state: 없음. 재요청 시작이 410이면 query cache의 `expired`를 `true`로 갱신해 만료 화면을 표시합니다.
- URL state: `reservationId` param, 이동 시 `location.state.reservationPrefill`
- server state: 예약 ID별 대안 쿼리. 재진입 시 만료와 재요청 여부를 다시 조회합니다.
- derived state: `canRebook`, 요약 문구

## Validation

- field: `reservationId`
  - rule: 양의 정수 (`parseReservationId`)
  - error message: 없음, 홈으로 replace 이동
- submit enabled condition: 시작 요청 중이 아닐 때

## UI Structure

```text
ReservationAlternativesPage
  Expired view (expired)
  Alternatives view
    Header
    Heading
    FailedReservationCard
    AlternativeRestaurantList
```

## Component Mapping

- HDS component: `Header`, `IconButton`, `Button`, `ImageFallback`
- app shared component: `PageFixedArea`
- page-local component: `FailedReservationCard`, `AlternativeRestaurantList`, `ReservationAlternativesExpired`
- icon: `BackIcon`, `NextIcon`, `StarFillIcon`
- 카테고리 라벨은 `mapRestaurantSummaryToRestaurant`를 재사용합니다. 만료 이미지는 `shared/assets/images/empty.webp`입니다.

## Error Handling

- API error: 위 Mutation 참고. 조회 오류는 공통 AsyncBoundary가 처리합니다.
- exceptional case: 응답 형태가 다르면 경계에서 Error를 던집니다.
- retry or fallback: 공통 boundary 재시도

## Navigation

- entry: 소식 알림(`reservationAlternatives`), 푸시
- route params: `reservationId`
- success redirect: 예약하기 화면 / 예약 상세 / 식당 상세 / 홈
- back behavior: 앱 안에서 들어왔으면 `navigate(-1)`, 푸시로 바로 들어와 돌아갈 화면이 없으면 홈으로 replace 이동합니다.
- auth redirect: `AuthOnlyRoute`

## Styling

- Tailwind layout: 모바일 단일 컬럼, Header fixed
- empty/loading/error layout: 만료 화면은 하단 탭을 제외한 영역에서 중앙 정렬하고 상단 여백 80px을 더합니다. 시안의 이미지 위·버튼 아래 여백 차이(80px)를 유지하되 화면 높이에 따라 배치됩니다.
- HASHI-319 만료 시안: [Figma 13355:47712](https://www.figma.com/design/UHaom01PvoRx2wRCYa1kS1/Hashi.kr?node-id=13355-47712). 기존 이미지 101×76px, 이미지→제목 24px, 제목 18px SemiBold(`sub-header-1`), 제목→본문 8px, 본문 13px Regular(`body-8`) 2줄, 본문→버튼 28px, 버튼 185×42px·cool-gray-900을 사용합니다. 상태 표시줄은 네이티브 영역이며 하단 탭은 앱 공통 레이아웃을 따릅니다.

## Open Questions

- 어디든 예약(ANYWHERE) 실패 건의 재요청 방식과 화면. 현재는 버튼을 숨깁니다.
- 인원 표기가 시안은 `성인`, 예약 폼은 `어른`입니다. 시안을 따랐습니다.

## Verification

- [x] vitest (`src/pages/reservationAlternatives`, `src/app/router`)
- [x] typecheck / eslint / prettier
- [x] HASHI-319: `e2e/reservation-failure-expiry.spec.ts`에서 Chromium 320·393·430×852px의 만료 문구·재요청/대안 목록 미노출·홈 이동을 확인합니다(API 응답 모킹).
- [ ] 실제 서버 연동 수동 확인
