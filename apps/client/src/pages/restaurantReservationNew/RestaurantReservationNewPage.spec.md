# Page Spec: `RestaurantReservationNew`

Jira: HASHI-78

## Purpose

- 로그인한 사용자가 식당 상세 페이지에서 예약 정보를 입력하고 예약 요청 확인 화면으로 이동할 수 있게 한다.
- 식당 요약·매장 정보 API를 조회해 실제 식당 정보와 영업시간을 예약 입력에 사용한다.

## Route

- path: `/restaurants/:restaurantId/reservations/new`
- path constant:
  - `ROUTES.restaurantReservationNew`
- route owner: `apps/client/src/app/router/routes.ts`
- layout: `RootLayout`
- access type:
  - `authOnly`
- guard:
  - `AuthOnlyRoute`
- lazy loading:
  - `lazyPages.restaurantReservationNew`
- bottom navigation:
  - no
- redirect:
  - unauthenticated: `ROUTES.loginRequired`
  - authenticated guest: none
- auth status:
  - uses `useAuthStatus`: no, guard owns auth status

## Location

- page path:
  - `apps/client/src/pages/restaurantReservationNew/RestaurantReservationNewPage.tsx`
- spec path:
  - `apps/client/src/pages/restaurantReservationNew/RestaurantReservationNewPage.spec.md`
- route registration:
  - existing `apps/client/src/app/router/path.ts`
  - existing `apps/client/src/app/router/lazy.ts`
  - existing `apps/client/src/app/router/routes.ts`

## Requirements

- [x] 상단에 `예약하기` 제목과 뒤로가기 버튼을 모바일 프레임 상단에 고정해 보여준다.
- [x] 뒤로가기 버튼은 입력이 있으면 나가기 확인 모달을 연다. 계속 작성은 입력을 유지하고, 나가기는 history의 draft를 지우고 이전 화면으로 돌아간다.
- [x] 식당명과 서버가 제공한 소개를 표시한다. 소개가 없으면 생략한다. 식당 이미지는 HDS `Thumbnail`을 사용하고, 이미지 URL이 없거나 로드에 실패하면 내부 fallback을 표시한다.
- [x] 예약자명은 trim 기준 1~50자로 입력한다.
- [x] 인원 선택은 어른, 청소년, 어린이 카운터를 보여주며 증감 버튼과 숫자 직접 입력을 지원한다.
- [x] 각 유형 인원은 초기 0명, 0~100명으로 제한하고 총 인원은 1명 이상이어야 한다.
- [x] 날짜 달력은 현재 월을 초기 표시 월로 사용한다.
- [x] 날짜 달력 헤더는 연도와 월을 2줄로 보여준다.
- [x] 오늘 및 오늘 이전 날짜는 선택할 수 없다.
- [x] 내일부터 오늘의 3개월 후까지 선택할 수 있다. 해당 월에 같은 날짜가 없으면 월말까지 허용한다.
- [x] 날짜를 변경하면 이전에 선택한 시간은 해제한다.
- [x] 시간은 선택 날짜의 개점부터 폐점 60분 전까지 30분 간격으로 생성한다. 슬롯이 없으면 해당 날짜도 비활성화한다.
- [x] 휴무이거나 영업시간이 없는 날짜는 선택할 수 없다.
- [x] 브레이크 타임에 포함되는 시간은 예약 시간 목록에서 제외한다.
- [x] 날짜가 선택되기 전에는 시간 버튼을 비활성화한다.
- [x] 선택한 시간만 선택 상태를 표시한다.
- [x] 요청사항은 HDS 박스형 textarea 기반의 선택 입력값으로 보여준다.
- [x] 요청사항은 최대 1000자까지 입력할 수 있고 현재 글자 수를 `0/1000` 형식으로 표시한다.
- [x] 미입력 필수값에는 별도 오류 문구 없이 CTA만 비활성화한다. 요청사항은 1000자 도달 시 제한 안내를 표시한다.
- [x] 필수값이 모두 확정되지 않으면 하단 `예약하기` CTA를 비활성화한다.
- [x] 활성화된 CTA 제출 시 `/reservations/request`로 이동한다.

## Data Dependencies

### Query

- query:
  - `GET /api/v1/restaurants/{restaurantId}/summary`
  - `GET /api/v1/restaurants/{restaurantId}/store-information`
- query key:
  - `restaurantDetailQueryKeys.main(restaurantId)`
  - `restaurantDetailQueryKeys.storeInformation(restaurantId)`
- request params: 양의 정수로 변환한 route `restaurantId`
- loading state: 두 query를 `useSuspenseQueries`로 병렬 실행하고 route Suspense fallback을 사용한다.
- error state: 공통 query 오류 정책과 route ErrorBoundary를 사용한다.
- empty state: 예약 필수 응답 필드가 없으면 잘못된 API 응답으로 실패 처리한다.
- refetch condition: 공통 TanStack Query stale 정책을 따른다.

### Mutation

- mutation: none
- request data: none
- submit enabled condition:
  - 예약자명 `trim()` 결과가 1~50글자
  - 총 인원 수가 1명 이상
  - 내일 이후 날짜 선택
  - 시간 선택
- success handling:
  - 현재 입력 화면의 history entry에 draft를 replace 저장한 뒤 예약 확인 화면으로 이동한다. 확인 화면에서 뒤로가면 전체 입력을 복원한다.
  - 빈 요청사항은 draft에서 생략한다.
- failure handling:
  - none, disabled CTA prevents invalid submit

## State

- local state:
  - `guestName`
  - `guestCounts`
  - `visibleMonth`
  - `selectedDate`
  - `selectedTime`
  - `requestNote`
  - owner: `useRestaurantReservationForm`
- form state:
  - page-local React state
  - `react-hook-form`, `zod`는 이번 티켓에서 추가하지 않는다.
- URL state:
  - `restaurantId` route param
- server state:
  - 식당 요약: 이름, 주소, 이미지, 예약 수수료
  - 매장 정보: 요일별 영업시간, 브레이크 타임, 휴무 여부
- derived state:
  - `totalGuestCount`
  - `isGuestNameValid`
  - `isSelectedDateValid`
  - `isSubmitEnabled`
  - owner: `useRestaurantReservationForm`

## Validation

- `guestName`
  - rule: `trim()` 결과가 1~50글자
  - error message: none
- `guestCounts`
  - rule: 각 유형 0~100명, 총합 1명 이상
  - error message: none
- `selectedDate`
  - rule: 내일~오늘의 3개월 후이며 해당 요일에 예약 슬롯이 있는 날짜
  - error message: none
- `selectedTime`
  - rule: 해당 날짜의 유효한 시간 슬롯 선택
  - error message: none
- submit enabled condition:
  - 모든 필수 rule이 true

## UI Structure

```text
RestaurantReservationNewPage
  useReservationRestaurant
  useRestaurantReservationForm
  Header
  ReservationRestaurantSummary
  Form
    ReservationUnderlineTextField
    GuestCounter x 3
    Calendar
    ReservationTimeSelector
    ReservationRequestNoteField
  ReservationBottomBar
```

## Component Mapping

- HDS component:
  - `Header`
  - `IconButton`
  - `Button`
  - `Calendar`
  - `Textarea` (`ReservationRequestNoteField` 내부)
  - `Thumbnail`
- app shared component:
  - none
- feature component:
  - `GuestCounter`
  - `ReservationUnderlineTextField`
  - `ReservationRequestNoteField`
  - `ReservationTimeSelector`
  - `ReservationBottomBar`
- page-local component:
  - `ReservationRestaurantSummary`
- icon:
  - `BackIcon`

## Error Handling

- API error:
  - 식당 조회의 5xx/network/timeout은 route ErrorBoundary에서 처리한다.
  - 404와 잘못된 응답은 공통 오류 정책에 따라 실패 상태로 처리한다.
- validation error:
  - visible error message 없음
  - CTA disabled 상태로만 표현
- exceptional case:
  - `restaurantId`가 양의 정수가 아니면 API를 호출하지 않고 오류로 처리한다.
- user-facing message: none
- retry or fallback: none

## Navigation

- entry:
  - 식당 상세 페이지의 예약하기 버튼
- links:
  - none
- route params:
  - `restaurantId`
- search params:
  - none
- success redirect:
  - `ROUTES.reservationRequest`
- failure redirect:
  - none
- back behavior:
  - 입력이 있으면 나가기 확인. 계속 작성은 유지, 나가기는 draft 제거 후 `navigate(-1)`.
- auth redirect:
  - unauthenticated users redirect to `ROUTES.loginRequired` through `AuthOnlyRoute`

## Prefill And Rebook

예약 실패 대안 화면과 식당 상세가 `location.state.reservationPrefill`(`ReservationFormPrefill`)로 폼을 미리 채운다.

- 우선순위: 기존 초안 복원(`checkIsReservationRequestDraft`) > prefill. prefill의 `restaurantId`가 현재 식당과 같을 때만 쓴다.
- prefill 값: 예약자 이름(있을 때), 인원, 요청사항(있을 때), 날짜, 시간(있을 때).
- 선택할 수 없는 날짜(오늘 이전, 3개월 초과, 영업하지 않는 요일)이면 날짜와 시간 없이 시작하고 달력은 이번 달을 보여준다. 시간이 그 날짜의 슬롯이 아니거나 거절된 시간이면 시간만 비운다.
- `rebook`(재요청)이 있으면 `rebook.rejectedTimes`(`YYYY-MM-DDTHH:mm:ss`)를 분 단위로 비교해 같은 날짜의 해당 슬롯만 비활성화하고 선택하지 못하게 한다. 다른 날짜의 같은 시간은 선택할 수 있다. 거절된 시간이 있는 날짜에는 선택 제한 안내를 표시한다.
- 제출 시 만드는 초안에 `rebook`을 그대로 담아 폼 -> 요청 화면 -> 뒤로가기 복원 후에도 거절된 슬롯이 계속 비활성화된다.
- 개발 서버 OpenAPI를 기준으로 연동합니다. 실제 예약 생성은 별도 QA에서 확인합니다.

## Verification

- [ ] 요청사항을 1000자까지만 입력할 수 있고 글자 수 counter가 표시된다.
- [ ] 요청사항이 예약 확인 draft에 포함된다.
- [ ] 식당 요약 응답의 ID, 이름, 주소, 이미지, 예약 수수료가 draft에 포함된다.
- [ ] 선택 날짜의 영업시간으로 예약 시간 목록을 생성한다.
- [ ] 휴무일과 브레이크 타임에는 예약할 수 없다.
- [ ] `pnpm --filter @hashi/client lint`
- [ ] `pnpm --filter @hashi/client typecheck`
- [ ] `pnpm --filter @hashi/client build`
- [ ] `pnpm --filter @hashi/client test`
- [ ] 주요 사용자 흐름 수동 확인
- [ ] route path / params / search params 확인
- [ ] access guard / redirect 확인
- [ ] bottom navigation layout 미포함 확인
- [ ] disabled / selected / submit 이동 상태 확인

## HASHI-285 Scope

- 기준: HASHI-PLAN main `8cda2b1`의 `RESTAURANT_RESERVATION_NEW`, `ANYWHERE_RESERVATION`, `RESERVATION_CONFIRM_DIALOG` 및 [초록색 예약 리디자인](https://www.figma.com/design/UHaom01PvoRx2wRCYa1kS1/Hashi.kr?node-id=11720-93082).
- 시안의 미입력 오류 문구 대신 명세의 필수값 미충족 시 CTA 비활성화 정책을 따른다. 요청사항 제한 안내는 별도로 제공한다.
- 시안의 고정 예시 시간이 아니라 기존 영업시간·브레이크타임·30분 간격 및 어디든 예약 시간 정책을 유지한다.
- 기존 API, draft 복원, 입력 이탈 확인, 포인트, 중복 요청 방지와 캐시 갱신 계약을 유지한다. 하늘색 신규 구현은 포함하지 않는다.
