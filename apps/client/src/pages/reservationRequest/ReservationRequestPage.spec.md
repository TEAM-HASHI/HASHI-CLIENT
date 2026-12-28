# ReservationRequestPage Spec

## Purpose

`/reservations/request`에서 예약자가 입력한 예약 정보를 확인하고, 보유 포인트를 적용한 뒤 최종 예약 진행 전 확인 모달을 보여준다.

예약 확인 모달에서 일반 예약 또는 어디든 예약 생성 API를 호출하고, 성공 응답의 예약 ID로 예약 요청 완료 화면에 이동한다.

보유 포인트 조회 API를 사용하고, 예약 생성 성공 후 포인트 잔액 query를 무효화한다.

## Route

- path: `/reservations/request`
- path constant: `ROUTES.reservationRequest`
- access: `authOnly`
- guard: `AuthOnlyRoute`
- bottom navigation: 없음
- route/lazy/routes 등록은 이미 존재하므로 변경하지 않는다.

## Source Design

- Figma node `2088:37445`: 포인트 미적용 상태
- Figma node `2094:63123`: 포인트 적용 상태
- Figma node `1735:37425`: 예약 진행 확인 모달
- Figma node `3313:74992`: 어디든 예약 식당 이미지 placeholder

## Data Dependencies

이전 예약하기 화면에서 `location.state`로 전달한 예약 draft를 사용한다.

```ts
type ReservationRequestDraft =
  | RestaurantReservationRequestDraft
  | AnywhereReservationRequestDraft

interface ReservationRequestDraftBase {
  restaurantName: string
  guestName: string
  guests: {
    adult: number
    teen: number
    child: number
  }
  date: string
  time: string
  requestNote?: string
}

interface RestaurantReservationRequestDraft extends ReservationRequestDraftBase {
  source?: 'restaurant'
  restaurantId: string
  restaurantAddress: string
  restaurantImageUrl: string | null
  reservationFee: number
}

interface AnywhereReservationRequestDraft extends ReservationRequestDraftBase {
  source: 'anywhere'
  restaurantId: null
  restaurantAddress: string
  restaurantImageUrl: null
}
```

직접 URL 진입처럼 `location.state`가 없거나 draft shape이 맞지 않으면 mock 예약을 표시하지 않고 홈으로 replace 이동한다.

보유 포인트는 `GET /api/v1/points/me`를 `pointQueryKeys.myBalance()`로 조회한다. 일반 예약의 결제 기준 금액은 식당 요약 API에서 draft로 전달한 `reservationFee`를 사용하고, 어디든 예약은 기본 수수료 4,000원을 사용한다.

- query mode: 페이지 렌더링에 필요한 값이므로 `useSuspenseQuery`를 사용한다.
- loading state: route Suspense fallback을 사용한다.
- error state: 공통 query 오류 정책과 route ErrorBoundary를 사용한다.
- zero balance state: `{ balance: 0 }`을 보유 포인트 0으로 표시한다.
- invalid response state: 응답 data가 `null`이거나 `balance`가 숫자가 아니면 계약 위반 오류로 처리한다.

예약 확인 모달에서 `예약`을 누르면 draft 유형에 맞는 API를 호출한다.

```http
POST /api/v1/reservations
POST /api/v1/reservations/anywhere
```

- `reservedAt`: draft의 `date`와 `time`을 `YYYY-MM-DDTHH:mm:ss`로 결합한다.
- `usedPoint`: 현재 화면에서 선택한 사용 포인트다.
- `amount`: 일반 예약은 `reservationFee - usedPoint`, 어디든 예약은 `4000 - usedPoint`다.
- 일반 예약은 문자열 route param을 양의 정수 `restaurantId`로 변환한다.
- 어디든 예약은 draft의 `restaurantName`, `restaurantAddress`를 전송한다.
- 빈 요청사항은 생략한다.
- 성공 응답에 `reservationId`가 없으면 실패로 처리한다.
- 생성 API의 `ReservationResponse` 전체를 `reservationCompletionQueryKeys.detail(reservationId)`에 메모리로 저장한다.
- 생성 성공 시 포인트와 내 예약 목록 캐시를 무효화하고 `/reservations/{reservationId}/complete`로 replace 이동한다.
- 완료 응답은 화면에서 소비하는 임시 메모리이며 예약 상세를 조회하거나 브라우저 저장소에 보존하지 않는다.
- 이전 입력 화면은 이동 전에 같은 history entry에 draft를 저장하여 확인 화면에서 뒤로가면 모든 입력을 복원한다.

공통 request는 로그인 후 메모리에 저장된 `accessToken`을 우선 사용한다. 로컬 개발에서는 ignored `.env.local`의 `VITE_DEV_USER_ACCESS_TOKEN`을 fallback으로 사용할 수 있으며 운영 빌드에서는 이 fallback을 사용하지 않는다.

## Requirements

### 상단 네비게이션

- HDS `Header`, `IconButton`, `BackIcon`을 사용한다.
- 상단 네비게이션은 `app-mobile-fixed-top`, `z-fixed`로 화면 상단에 고정한다.
- 본문은 고정 헤더 높이만큼 상단 여백을 둔다.
- title은 `예약하기`다.
- 뒤로가기 클릭 시 `navigate(-1)`을 호출한다.

### 예약 정보 확인

다음 항목을 표시한다.

- 식당 이미지
- 식당명
- 예약자
- 인원
- 식당 주소
- 식당 방문 일정

인원은 0명인 타입을 제외하고 `어른`, `청소년`, `어린이` 순서로 표시한다.

방문 일정은 `YYYY.M.D. HH:mm` 형식으로 표시한다.

식당 주소는 `location.state.restaurantAddress`를 표시한다. 일반 예약은 식당 요약 API 값, 어디든 예약은 사용자가 입력한 값을 이전 단계에서 전달한다.

예약 정보 영역과 예약 확인 모달의 식당 주소는 라벨을 제외한 남은 가로폭을 사용한다. 공간이 부족할 때만 전체 내용을 보존한 채 자연스럽게 줄바꿈하며 말줄임표로 생략하지 않는다.

식당 이미지는 다음 우선순위로 표시한다.

1. `restaurantImageUrl`이 있고 로드에 성공하면 해당 이미지 표시
2. 어디든 예약(`source: 'anywhere'`)에서 넘어왔고 이미지가 없으면 Figma `2-a` placeholder 표시
3. 일반 예약에서 이미지가 없거나 이미지 로드에 실패하면 HDS `Thumbnail` fallback 표시

### 포인트

- `GET /api/v1/points/me` 응답의 보유 포인트를 사용한다.
- 남은 보유 포인트를 표시한다.
- 사용 포인트 입력값은 숫자만 허용한다.
- 숫자가 아닌 문자는 제거한다.
- 빈 입력은 `0원`으로 처리한다.
- 최대 사용 가능 포인트는 `min(availablePoint, paymentAmount)`다.
- 한도 초과 입력 시 입력값을 즉시 최대 사용 가능 포인트로 보정한다.
- `전액사용` 클릭 시 최대 사용 가능 포인트를 적용한다.
- `전액사용` 적용 후에도 입력값을 지우거나 줄여 사용 포인트를 다시 수정할 수 있다.
- 입력 DOM 값은 숫자만 유지하고 `원` 접미사는 별도 시각 요소로 표시한다.
- 남은 포인트는 `availablePoint - usedPoint`다.
- 최종 결제 금액은 `paymentAmount - usedPoint`이며 0원 미만으로 내려가지 않는다.

### 예약 안내

Figma의 예약 안내 문구를 page copy로 노출한다.

### 예약 요청 CTA

- HDS `Button`을 사용한다.
- 항상 활성화한다.
- 클릭 시 `/reservations/request` 안에서 예약 확인 모달을 연다.

### 예약 확인 모달

- HDS `Dialog`를 사용한다.
- route를 추가하지 않는다.
- 모달은 예약자, 인원, 식당 주소, 식당 방문 일정, 최종 결제 금액을 표시한다.
- 결제 금액이 0원이어도 `예약 확정 시 계좌이체로 결제를 진행합니다.`와 `결제금은 예약 확정 시 정상처리됩니다.` 안내를 표시한다.
- `취소`로만 모달을 닫으며 draft와 포인트 적용 상태를 유지한다. 요청 여부와 관계없이 바깥 클릭과 Escape로는 닫히지 않는다.
- `예약` 클릭 시 현재 시각으로 예약 날짜를 다시 검증한 뒤 draft 종류에 맞는 예약 생성 mutation을 실행한다.
- 기존 입력 화면과 동일하게 브라우저 로컬 날짜 기준 오늘·과거 날짜를 차단한다. 확인 화면이나 모달을 열어 둔 채 자정이 지나도 생성 API를 호출하지 않는다.
- 차단 시 모달을 닫고 `내일부터 예약할 수 있어요. 날짜를 다시 선택해주세요.` 토스트를 표시한다. 일반/어디든 예약의 이전 입력 history entry로 돌아가 저장된 draft를 복원하고 날짜를 다시 선택하게 한다. 입력 화면을 새 entry로 만들지 않아 재선택이나 예약 종료 시 동일 폼으로 되돌아오는 이력이 쌓이지 않는다.
- 서버 날짜 정책·시간대 정책 변경은 이 프런트엔드 보완 범위에 포함하지 않는다.
- mutation 진행 중에는 `예약`, `취소` 버튼을 비활성화하고 모달 닫기를 막는다.
- mutation 상태가 다시 렌더링되기 전에도 동기 잠금으로 중복 예약 생성과 취소를 막는다.
- 성공 시 모달을 닫고 `/reservations/{reservationId}/complete` 예약 요청 완료 화면으로 replace 이동한다.
- 실패 시 `예약 진행 중 문제가 발생했어요. 잠시후 다시 시도해주세요` 토스트를 한 번 표시하고 모달·예약 정보·포인트 상태를 유지한다.

## State

- `location.state`: 이전 화면에서 전달한 예약 draft
- server state:
  - `pointQueryKeys.myBalance()`: 현재 사용자 포인트 잔액
- local state:
  - `usedPoint`
  - `isConfirmOpen`
  - reservation creation mutation state
- derived state:
  - `remainingPoint`
  - `finalPaymentAmount`
  - formatted guest text
  - formatted visit date/time

## Component Mapping

- HDS:
  - `Header`
  - `IconButton`
  - `Button`
  - `Dialog`
  - `Thumbnail` (`ImageFallback` fallback 포함)
- HDS Icons:
  - `BackIcon`
  - `CheckIcon`
  - `HashiPointMarkIcon`
  - `HashiPlaceholderIcon`
- Page-local:
  - `ReservationRequestInfoSection`
  - `ReservationPointSection`
  - `ReservationNoticeSection`
  - `ReservationConfirmDialog`
  - `useCreateReservationMutation`
  - `createReservation`
- Feature:
  - `myPointBalanceQueryOptions`
  - `pointQueryKeys`
  - `features/reservation/formatReservationGuestSummary`
  - `features/reservation/formatReservationDraftDateTime`
- Route/shared 영향:
  - 새 route 추가 없음
  - shared API client의 액세스 토큰 주입 정책 갱신
  - 일반 예약 식당 이미지는 HDS `Thumbnail` 사용
  - 어디든 예약 식당 이미지 fallback은 HDS `HashiPlaceholderIcon` 사용
  - `@hashi/hds-icons`에 `HashiPointMarkIcon`, `HashiPlaceholderIcon` 추가

## Rebook Submit

- 초안(`RestaurantReservationRequestDraft`)에 `rebook`이 있으면 확인 모달의 최종 요청이 `POST /api/v1/reservations/{rebook.reservationId}/rebook`(`api/rebookReservation.ts`)으로 간다. 없으면 기존 `createReservation`이다.
- 본문: `reservedAt`(`<date>T<time>:00`), `usedPoint`, `amount`(`reservationFee - usedPoint`), `reserverName`, `adultCount`, `teenCount`, `childCount`, 비어 있지 않은 `requestNote`, 있을 때만 `rebookToken`.
- 응답은 `createReservation`과 같은 `ReservationResponse`이며 `reservationId`가 없으면 오류로 본다. 재요청 응답이 `CANCELED`이면 해당 완료 캐시를 제거하고 원래 실패 예약의 대안 화면으로 replace 이동한다. 사용자는 기존 `rebook/start` 흐름으로 새 작성 증명을 받는다. 그 외 성공 응답은 기존 완료 캐시와 완료 화면 이동을 유지한다.
- 오류 코드 `RESERVATION-012`(이미 다른 조건으로 다시 예약), `RESERVATION-013`(재예약 가능 기간 경과), `RESERVATION-014`(이전에 예약이 어려웠던 날짜와 시간)는 `errorCatalog`의 메시지를 토스트로 보여 준다. 그 밖의 오류는 기존 일반 토스트를 쓴다.
- 개발 서버 OpenAPI를 기준으로 연동합니다. 실제 예약 생성은 별도 QA에서 확인합니다.

## Verification

- 유효한 `location.state` 기반으로 예약 정보가 렌더링된다.
- draft state가 없거나 잘못되면 홈으로 replace 이동한다.
- 어디든 예약 state는 사용자가 입력한 식당명/식당 주소를 렌더링한다.
- 어디든 예약 state에서 식당 이미지가 없으면 `2-a` placeholder를 렌더링한다.
- 숫자가 아닌 포인트 입력은 제거된다.
- 포인트 입력이 최대 사용 가능 금액을 넘으면 즉시 보정된다.
- `전액사용` 클릭 시 최대 사용 가능 포인트가 적용된다.
- `전액사용` 클릭 후 포인트 입력값을 다시 수정할 수 있다.
- 최종 결제 금액과 남은 포인트가 갱신된다.
- `예약 요청` 클릭 시 확인 모달이 열린다.
- `취소` 클릭 시 확인 모달이 닫힌다.
- `예약`을 대기 없이 연속 클릭해도 예약 생성 요청은 한 번만 실행된다.
- 예약 생성 요청 중에는 `취소`와 Escape로 확인 모달을 닫을 수 없다.
- 일반 예약 draft가 `/api/v1/reservations` 요청 스키마로 변환된다.
- 어디든 예약 draft가 `/api/v1/reservations/anywhere` 요청 스키마로 변환된다.
- 포인트 조회 응답이 보유 포인트와 최대 사용 가능 포인트 계산에 반영된다.
- 일반 예약은 식당 요약 응답의 `reservationFee`를 결제 기준으로 사용한다.
- 예약 생성 성공 시 포인트 잔액 query가 무효화된다.
- 예약 생성 성공 시 응답의 `reservationId`로 예약 요청 완료 화면에 replace 이동한다.
- 예약 생성 실패 시 모달을 유지한다.
- 예약 생성 중 확인 버튼이 비활성화된다.

검증 명령:

```bash
corepack pnpm --filter @hashi/client lint
corepack pnpm --filter @hashi/client typecheck
corepack pnpm --filter @hashi/client test -- ReservationRequestPage
corepack pnpm --filter @hashi/client build
```

## Review Follow-up Verification

- draft 검증은 예약자명(앞뒤 공백 제거 후 1~50자), 유형별 정수 인원 0~100명·총합 1명 이상, 유효한 `YYYY-MM-DD` 날짜와 `HH:mm` 시간, 요청사항 1,000자 이하를 확인한다. 어디든 예약은 식당명·주소도 각각 앞뒤 공백 제거 후 1~200자로 검증한다. 잘못된 draft는 홈으로 replace 이동한다.
- 예약 생성 API 실패 또는 응답의 예약 ID 누락 시 `예약 요청 중 문제가 발생했어요. 다시 시도해주세요.` 토스트를 한 번 표시한다. 오류 기록은 유지하며 공통 기본 토스트와 중복하지 않는다.
- 실패 시 모달·예약 정보·사용 포인트를 보존한다. 재시도는 기존 동기 잠금 정책을 유지한다.
- `reservationDraft.test.ts`, `useCreateReservationMutation.test.tsx`, `ReservationRequestPage.test.tsx`로 경계값·오류 문구·오류 기록·실패 후 상태를 검증한다.
