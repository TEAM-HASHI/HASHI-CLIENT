# Hook Spec: `useRestaurantDetailActions`

## Purpose

일반 상세, 오늘의 식당, 지도 상세가 공유하는 식당 상세 액션 흐름을 캡슐화한다.
인증이 필요한 액션의 auth gate 상태, 카카오 로그인 시작, 예약 이동, 메뉴 상세 이동,
컬렉션 저장 모달 진입을 한 곳에서 관리한다.
리뷰 작성 가능 여부 확인과 이동은 `useRestaurantReviewWriteNavigation`에 위임하고 로그인 안내를 연결한다.

## Hook Type

- [ ] app shared hook
- [x] feature hook
- [ ] page-local hook
- [ ] data fetching hook
- [x] form or interaction hook

## Spec Location

- spec path: `apps/client/src/features/restaurantDetail/hooks/useRestaurantDetailActions.spec.md`
- implementation path: `apps/client/src/features/restaurantDetail/hooks/useRestaurantDetailActions.ts`

## Usage

- 사용 위치:
  - `apps/client/src/pages/restaurantDetail/RestaurantDetailPage.tsx`
  - `apps/client/src/pages/todayRestaurant/TodayRestaurantPage.tsx`
  - `apps/client/src/pages/map/MapPage.tsx`
- 이 hook을 사용하는 page가 직접 담당하지 않아도 되는 책임:
  - 좋아요/예약 클릭 시 인증 필요 여부 판단
  - auth gate bottom sheet open 상태 관리
  - 기존 route state와 세션을 유지한 컬렉션 저장 모달 진입
  - 카카오 OAuth 시작 시 현재 location 기반 redirect path 전달
  - 식당 예약 생성 route 이동
  - 메뉴 상세 route 이동과 menu detail source state 전달
  - 리뷰 작성 액션과 로그인/작성 불가 안내 연결

## Inputs

### `restaurantId`

- type: `string`
- required: `true`
- description: 예약 route와 메뉴 상세 route를 생성할 때 사용하는 식당 id.

### `menuDetailSource`

- type: `RestaurantMenuDetailSource`
- required: `true`
- description: 메뉴 상세 화면이 이전 상세 화면 종류를 복원할 수 있도록 route state에 전달하는 source 값.

### `activeTab`

- type: `RestaurantDetailTab`
- required: `true`
- description: 컬렉션 생성 화면을 다녀올 때 복원할 현재 탭. 저장 진입 시 현재 식당 ID와 함께 route state에 보존한다.

- `onAuthRequired?: () => void`: 생략 시 기존 로그인 바텀시트를 사용한다. 지도는 복귀 주소를 포함한 로그인 유도 화면 이동을 전달한다.
- `onSave?: () => void`: 인증 확인 후 실행할 저장 진입 처리. 지도는 기존 로컬 컬렉션 모달을 열고, 생략 시 기존 route state 방식으로 연다.

## Return Shape

`onReviewUnavailable: () => void`를 필수 입력으로 받아 작성 가능한 예약이 없을 때 content의 안내 모달을 연다.

```ts
const {
  isAuthGateOpen,
  onAuthGateOpenChange,
  onPressKakao,
  onPressLike,
  onPressMenuItem,
  onPressReservation,
  onPressWriteReview,
} = useRestaurantDetailActions({
  menuDetailSource,
  restaurantId,
  activeTab,
  onReviewUnavailable,
})
```

### `state`

- `isAuthGateOpen`: 인증이 필요한 액션에서 로그인 유도 bottom sheet가 열려 있는지 나타낸다.

### `action`

- `onPressWriteReview`: 리뷰 작성 가능 여부를 확인한 뒤 로그인 안내, 작성 불가 안내 또는 리뷰 작성 이동으로 연결한다.
- `onAuthGateOpenChange`: auth gate bottom sheet open 상태를 외부 UI와 동기화한다.
- `onPressKakao`: 현재 location을 redirect path로 보존한 뒤 Kakao OAuth를 시작한다.
- `onPressLike`: 인증 전에는 auth gate를 열고, 인증 후에는 컬렉션 저장 모달 진입 상태를 현재 경로에 기록한다.
- `onPressMenuItem`: 선택한 메뉴의 상세 route로 이동하고 source state를 전달한다. 식당 상세·오늘의 식당의 메뉴 탭에서 들어가면 목록 복귀용 위치와 페이지 수를 메모리에 저장하고, 현재 이력에는 일회성 복원 키를 남긴다.
- `onPressReservation`: 인증 전에는 auth gate를 열고, 인증 후에는 식당 예약 생성 route로 이동한다.

## Behavior

1. hook 초기화 시 `useAuthStatus`, `useKakaoOAuthStart`, router navigate/location을 준비한다.
2. 사용자가 좋아요를 누르면 인증 여부를 확인한다.
3. 인증되지 않은 상태라면 auth gate bottom sheet를 연다.
4. 인증된 상태라면 `getCollectionSaveState`로 현재 state와 세션을 보존하며 `RootLayout`의 컬렉션 저장 모달을 연다.
5. 사용자가 예약하기를 누르면 인증되지 않은 상태에서는 auth gate를 열고, 인증된 상태에서는 예약 생성 route로 이동한다.
6. 사용자가 메뉴를 누르면 인증 여부와 무관하게 메뉴 상세 route로 이동하고 `menuDetailSource`를 route state로 전달한다.
7. 사용자가 auth gate에서 카카오 로그인을 선택하면 현재 location 기반 path를 OAuth redirect 대상으로 전달한다.
8. 지도에서 예약·리뷰 작성 화면으로 이동하기 전에 현재 지도 history에 일회성 복귀 표시를 남긴다. 상세 탭·스크롤·리뷰 정렬 복원은 지도 페이지의 책임이다.

## Reservation Prefill Forwarding

- 예약 실패 대안 화면에서 대안 식당 상세로 올 때 `location.state.reservationPrefill`이 함께 온다.
- `onPressReservation`은 `getReservationFormPrefill(location.state)`가 있고 `restaurantId`가 이 식당과 같으면 `{ state: { reservationPrefill } }`와 함께 예약 route로 이동한다. 그렇지 않으면 기존처럼 state 없이 이동한다.
- `onPressMenuItem`도 같은 조건의 prefill이 있으면 메뉴 상세 route state에 `reservationPrefill`을 함께 담아 메뉴 상세를 거쳐도 유지한다.
- 서버(HASHI-SERVER#340)가 아직 배포되지 않아 실제 서버와는 검증하지 못했다.

## Side Effects

- API 호출: 리뷰 작성 시 `useRestaurantReviewWriteNavigation`을 통해 방문 완료 예약을 조회함
- cache update/invalidation: 없음
- localStorage/sessionStorage: 직접 접근하지 않음
- navigation:
  - `getRestaurantReservationNewPath(restaurantId)`로 이동
  - `getRestaurantMenuDetailPath(restaurantId, menuId)`로 이동
  - Kakao OAuth 시작 시 현재 route path를 redirect 값으로 전달
- alert/toast: 없음
- logging/tracking: 없음

## Error Handling

- 리뷰 작성 요청의 오류와 세션 변경 방어는 `useRestaurantReviewWriteNavigation`이 처리한다.
- OAuth 시작 중 발생하는 세부 에러 처리는 `useKakaoOAuthStart`의 책임이다.
- route 생성에 필요한 `restaurantId`, `menuId`, `menuDetailSource` 값은 호출부가 유효한 값을 전달한다.

## Dependencies

- auth status: `useAuthStatus`
- OAuth start: `useKakaoOAuthStart`
- router: `useNavigate`, `useLocation`
- route helpers:
  - `getPathFromLocation`
  - `getRestaurantMenuDetailPath`
  - `getRestaurantReservationNewPath`

## Non-Goals

- 식당 상세 데이터 조회, 메뉴/리뷰 무한스크롤, 탭 상태 관리는 `useRestaurantDetailContent`가 소유한다.
- 리뷰 작성 가능 여부와 리뷰 작성 route 이동은 `useRestaurantReviewWriteNavigation`이 소유한다.
- 오늘의 식당 다시 추천받기 mutation과 상세 상태 reset은 `TodayRestaurantPage`가 소유한다.
- 저장 요청과 조회 캐시 갱신은 기존 컬렉션 저장 모달과 mutation이 소유한다.
- UI markup과 style은 `RestaurantDetailTemplate`, `AuthGateBottomSheet`, 컬렉션 저장 모달이 소유한다.

## Verification

- [ ] 비인증 사용자가 좋아요를 누르면 auth gate가 열린다.
- [ ] 인증 사용자가 저장하기를 누르면 컬렉션 저장 모달이 열린다.
- [ ] 비인증 사용자가 예약하기를 누르면 auth gate가 열린다.
- [ ] 인증 사용자가 예약하기를 누르면 예약 생성 route로 이동한다.
- [ ] 메뉴를 누르면 메뉴 상세 route로 이동하고 source state를 전달한다.
- [ ] auth gate에서 카카오 로그인을 누르면 현재 location 기반 redirect path로 OAuth를 시작한다.
- [ ] `pnpm typecheck`
- [ ] `pnpm lint`
