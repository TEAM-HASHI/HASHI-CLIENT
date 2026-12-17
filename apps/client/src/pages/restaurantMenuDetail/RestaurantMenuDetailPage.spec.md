# Page Spec: `RestaurantMenuDetailPage`

## Purpose

- 사용자가 식당 메뉴 카드에서 진입해 선택한 메뉴의 이미지, 이름, 가격, 설명과 다른 메뉴 목록을 확인할 수 있는 모바일 웹 페이지입니다.

## Route

- path: `/restaurants/:restaurantId/menus/:menuId`
- path constant:
  - `ROUTES.restaurantMenuDetail`
- route owner:
  - `apps/client/src/pages/restaurantMenuDetail`
- layout:
  - `RootLayout`
- access type:
  - public
- guard:
  - none
- lazy loading:
  - `lazyPages.restaurantMenuDetail`
- bottom navigation:
  - no

## Requirements

- [ ] Header는 식당명을 한 줄 말줄임 처리하고 뒤로가기, 공유 액션을 제공합니다.
- [ ] 공유 클릭 시 `ROUTES.restaurantMenuDetail` 기준 메뉴 상세 링크를 현재 origin 기준 absolute URL로 클립보드에 복사하고 복사 성공 Toast를 표시합니다.
- [ ] 매장 정보, 메뉴, 사진, 리뷰 탭을 표시하고 `메뉴` 탭을 선택 상태로 둡니다.
- [ ] 사진 탭은 식당 상세와 동일한 사진 source/cache의 전체 공개 사진 수를 표시합니다. source 미연결 또는 개수 조회 실패 시 임의의 숫자를 표시하지 않습니다. 제품 화면에는 목데이터를 연결하지 않습니다.
- [ ] 메뉴 상세 route 진입 또는 `menuId` 변경 시 페이지 스크롤을 최상단으로 초기화합니다.
- [ ] 선택 메뉴 `detailImage`와 다른 메뉴 `listImage`는 MediaImage READY의 `defaultSource.url`을 사용합니다. asset이 없을 때만 기존 `imageUrl`을 사용하고 PROCESSING/FAILED 또는 로드 실패는 HDS `ImageFallback`으로 표시합니다.
- [ ] route param `restaurantId`, `menuId`가 유효한 양의 정수가 아니면 `NotFoundPage`를 표시합니다.
- [ ] 메뉴 상세 API가 404를 반환하거나 성공 응답에 메뉴 데이터가 없으면 메뉴 영역에 찾을 수 없다는 안내를 표시하고, 식당 헤더·탭·저장·예약 액션을 유지합니다.
- [ ] 선택한 메뉴 이름, 가격, 설명을 표시합니다.
- [ ] 다른 메뉴 목록은 현재 선택 메뉴를 제외하고 커서 기반 무한스크롤로 표시합니다. 추가 조회 실패 시 기존 목록을 유지하고 실패한 cursor를 재시도합니다.
- [ ] 다른 메뉴 목록은 식당 메뉴 목록 API에 `excludeMenuId`를 전달해 조회하고, 서버 `main` 값이 true인 메뉴에만 대표 배지를 표시합니다.
- [ ] 다른 메뉴 총 개수는 메뉴 상세 API의 `otherMenuCount`를 기준으로 표시합니다.
- [ ] 다른 메뉴 카드는 같은 route의 다른 `menuId`로 replace 이동한다. 뒤로가기는 메뉴 목록 탭과 기존 스크롤 위치를 복원하며, 추가 조회한 메뉴 페이지도 유지한다. 오늘의 식당에서 왔다면 기존 식당 ID를 유지한다.
- [ ] 하단 fixed bar에는 북마크와 공개 저장 수, `예약하기`가 표시됩니다. 로그인 사용자의 `saved`에 따라 아이콘과 `aria-pressed`를 반영하며 접근성 이름은 `저장하기`입니다.
- [ ] 비로그인 사용자가 예약하기 또는 저장하기를 누르면 로그인 유도 바텀시트를 표시합니다.
- [ ] 로그인 사용자가 예약하기를 누르면 `ROUTES.restaurantReservationNew`로 이동합니다.
- [ ] 로그인 사용자가 저장하기를 누르면 기존 컬렉션 저장 모달을 표시합니다. 메뉴 진입 source를 유지합니다.
- [ ] `location.state.source`가 `today`이면 탭·뒤로가기는 `/restaurants/today`로 이동하고 현재 식당 ID와 목적 탭을 전달합니다.
- [ ] `location.state.source`가 없거나 `detail`이면 탭·뒤로가기는 `/restaurants/:restaurantId`로 이동합니다.
- [x] `location.state.source`가 `map`이면 뒤로가기는 지도 상세의 메뉴 탭, 매장 정보/사진/리뷰 탭 클릭은 지도 상세의 해당 탭으로 복귀합니다. `mapRestaurantId`와 `activeTab`을 한 번 사용하는 route state로 전달하며, 지도 쪽 세션에 해당 선택 식당이 있을 때 적용합니다. 다른 메뉴 카드는 replace 이동하여 메뉴 history가 누적되지 않습니다.
- [ ] 매장 정보/사진/리뷰 탭 이동 시 destination route state에 `activeTab`을 넘깁니다.
- [ ] 서버/API 연동 기준으로 식당 요약, 메뉴 상세, 메뉴 목록 데이터를 조회합니다.

## Data Dependencies

### HASHI-288 원화 예상 가격 연결

- 서버 계약: `HASHI-SERVER/docs/contracts/menu-exchange-rate.md`. 일반 식당과 오늘의 식당은 같은 공개 메뉴 API를 사용한다.
- 목록은 `GET /api/v1/restaurants/{restaurantId}/menus`와 기존 `restaurantDetailQueryKeys.menus(...)` 무한 조회를, 상세는 `GET /api/v1/restaurants/{restaurantId}/menus/{menuId}`와 `restaurantDetailQueryKeys.menu(...)`를 재사용한다.
- 환산 응답의 `appliedDate`·`quotedDate`·`krwPer100Jpy`를 메뉴 캐시에 보존해 같은 식당의 목록·추가 페이지·상세 기준을 비교한다. 날짜가 같아도 환율 값이 다르면 변경으로 감지한다.
- 가장 최근 조회된 기준과 다른 메뉴는 원본 가격으로 표시하고 해당 캐시를 무효화한다. 활성 목록·상세는 재조회하며, 비활성 캐시는 다음 진입 시 갱신한다. 재조회 실패 시 기준이 다른 원화 금액을 표시하거나 자동 재시도를 반복하지 않는다.
- 환산 금액이 있어도 기준 메타데이터가 빠졌으면 원본 가격으로 표시한다.
- 기존 `currency`·`price`는 원본 가격, `wonEstimate.amount`는 서버가 반올림한 원화 예상 가격이다. 프론트는 환율을 별도로 조회하거나 금액을 재계산·반올림하지 않는다.
- 통화 선택은 추가 API 요청 없이 화면 상태만 변경한다. 기존 query key와 최초·추가 조회의 로딩·빈 상태·오류·재시도 계약을 유지한다.

- 사진 개수는 기존 `useRestaurantPhotos(restaurantId, false)`의 counts query를 재사용합니다. 메뉴 상세에서는 사진 목록 infinite query를 실행하지 않습니다.
- 공개 `GET /api/v1/restaurants/{restaurantId}/photos`의 counts를 공유 사진 query로 사용합니다. 오류·미확인 개수를 목데이터 또는 0으로 대체하지 않습니다.

- query: restaurant summary
- endpoint: `GET /api/v1/restaurants/{restaurantId}/summary`
- enabled condition: route param `restaurantId`, `menuId` is valid positive integer
- request params:
  - path: `restaurantId`
- response usage:
  - Header 식당명
  - 리뷰 탭 count
- loading state: page loading
- error state: 404는 `NotFoundPage`, 나머지는 ErrorBoundary
- retry: summary query는 자동 재시도 없음

- query: restaurant menu detail
- endpoint: `GET /api/v1/restaurants/{restaurantId}/menus/{menuId}`
- enabled condition: route param `restaurantId`, `menuId` is valid positive integer
- request params:
  - path: `restaurantId`
  - path: `menuId`
- response usage:
  - 선택 메뉴 이미지, 이름, 원본 가격과 `wonEstimate.amount`, 설명
  - 다른 메뉴 총 개수 `otherMenuCount`
- loading state: 식당 헤더·탭·하단 액션은 유지하고 메뉴 영역에서 로딩을 표시
- error state: 404는 메뉴 없음 안내. 네트워크·타임아웃·5xx는 공통 정책으로 최대 한 번 자동 재시도하고, 실패 시 메뉴 영역의 `다시 시도`로 동일 메뉴를 재조회한다. 페이지 오류 경계로 전파하지 않는다.
- empty state: 응답 `data`가 null이거나 `menuId/name`이 없으면 메뉴 없음 안내

- query: restaurant menus
- endpoint: `GET /api/v1/restaurants/{restaurantId}/menus`
- enabled condition: 유효한 route params; 메뉴 상세의 메뉴 탭에서 진입 즉시 조회 (다른 탭은 부모 상세 페이지로 이동)
- request params:
  - path: `restaurantId`
  - query: `excludeMenuId=menuId`
  - query: `size=10`
  - query: 다음 페이지 `cursor`
- response usage:
  - 다른 메뉴 목록과 각 항목의 `wonEstimate.amount`
- loading state: 최초 조회와 최초 실패 후 재시도는 다른 메뉴 영역에만 스켈레톤을 표시하며, 선택 메뉴와 페이지 액션은 유지합니다.
- error state: 최초 실패는 다른 메뉴 영역 재시도; 추가 조회 실패는 기존 목록 유지 및 실패한 cursor 재시도. 이 목록 오류는 page critical error에 포함하지 않음

- query: restaurant save summary (`useRestaurantSaveSummary`)
- endpoints: 공개 `GET /api/v1/restaurants/save-counts`, 로그인 전용 `GET /api/v1/users/me/restaurant-saves`; query `restaurantIds`
- enabled condition: 유효한 식당 ID; saved-state query는 로그인 시에만 실행
- cache: count는 식당 ID, saved는 식당 ID + `sessionVersion`으로 분리하며 로그아웃/세션 전환 시 이전 saved 응답을 재사용하지 않음
- fallback: count 미확인/실패 시 숫자를 숨기고 saved는 false; 임의의 `0`을 만들지 않음

## State

- local state:
  - 선택 통화 (엔화/원화), 상세와 다른 메뉴가 공유
  - auth gate bottom sheet open/closed
- URL state:
  - `restaurantId`
  - `menuId`
  - `location.state.source`
  - `location.state.reservationPrefill`: 이 식당의 prefill이면 예약하기·다른 메뉴·탭 이동 state에 그대로 이어 전달
- server state:
  - restaurant summary
  - restaurant menu detail
  - restaurant menus infinite pages
  - public save count and session-scoped authenticated saved state
- derived state:
  - selected menu from menu detail response
  - other menus from menu list excluding selected `menuId`

## Component Mapping

- HDS component:
  - `Header`
  - `IconButton`
  - `Tabs`
  - `Button`
  - `Badge`
  - `Dialog`
  - `ImageFallback`
- app shared component:
  - `BottomActionBar`
  - `ShareIconButton`
  - `LoadingScreen`
- feature component:
  - `RestaurantDetailTabs`
  - `RestaurantMenuListSection`
  - `RestaurantBottomBar`
  - `RestaurantImage`
- page-local component:
  - `RestaurantSelectedMenuSection`
  - `RestaurantOtherMenuSection`
- icon:
  - `BackIcon`

## HASHI-284 메뉴 리디자인

- 기준: HASHI-PLAN main `0a9873f`의 `RESTAURANT_MENU`, `RES_TODAY_RESTAURANT_MENU`와 [Figma 초록색 메뉴 영역](https://www.figma.com/design/UHaom01PvoRx2wRCYa1kS1/Hashi.kr?node-id=11720-76931).
- 메뉴 목록·상세·다른 메뉴는 기존 조회, 이미지 fallback, 선택·이동·저장·예약 로직을 재사용한다.
- 일반 식당·오늘의 식당의 메뉴 목록, 선택 메뉴 상세와 다른 메뉴는 엔화·원화 선택을 제공한다. 상세와 다른 메뉴는 같은 선택을 공유하며, 추가 조회한 메뉴도 현재 선택을 따른다. 최초 선택은 엔화다.
- 환산값이 null이거나 누락됐거나 유효하지 않은 메뉴는 원본 통화·가격을 유지한다. 표시 중인 메뉴 전체에 유효한 환산값이 없으면 원화 버튼을 비활성화하고 엔화를 표시한다. 유효한 0원은 누락으로 취급하지 않는다.
- 환율 안내는 사용자가 열고 닫으며 닫은 뒤 자동으로 다시 열리지 않는다. 바깥 영역의 포인터 입력으로도 닫히며, 누른 대상의 기본 동작과 포커스를 유지한다.
- 환율 안내가 열렸을 때 Escape는 안내만 닫고 바깥 상세 화면은 유지한다. Escape나 닫기 버튼으로 안내를 닫으면 환율 안내 버튼으로 포커스를 돌려준다.
- 대표 메뉴에는 목록·선택 메뉴 상세 모두 대표 배지를 표시한다. 선택 메뉴 상세의 배지가 Figma에 없더라도 기획 계약을 유지한다.
- 빈 화면은 공통 빈 상태를 재사용한다. Figma에 안내 문구가 없지만 명세에 따라 일반 메뉴는 `아직 등록된 메뉴가 없어요.`, 오늘의 식당은 `메뉴 리스트를 준비중이에요.`를 유지한다.
- 메뉴 상세의 하단은 저장·예약하기를 제공하고, 오늘의 식당 화면은 저장·다시 추천 받기·예약하기를 제공한다.
- 사진·리뷰 기능과 데이터 공급 계약은 이번 작업에서 변경하지 않는다.

## Verification

- [ ] 직접 URL `/restaurants/10/menus/100`에서 메뉴 상세 API 응답 기반 화면이 렌더링됩니다.
- [ ] 다른 메뉴 카드 클릭 시 `/restaurants/{restaurantId}/menus/{menuId}`로 이동합니다.
- [ ] `pnpm --filter @hashi/client typecheck`
- [ ] `pnpm --filter @hashi/client exec vitest run src/pages/restaurantMenuDetail/RestaurantMenuDetailPage.test.tsx src/features/restaurantDetail/api/restaurantDetailApi.test.ts`
- [ ] `pnpm --filter @hashi/client build`

## SEO

- 유효한 공개 메뉴 API 응답은 `noindex, follow`, 유효하지 않은 ID와 404는 `noindex, nofollow`입니다.
- canonical: `https://www.hashi.kr/restaurants/{restaurantId}/menus/{menuId}`
- 제목과 설명은 메뉴명, 식당명, 화면에 실제 노출되는 메뉴 정보를 사용합니다.
- 정적 HTML에 `MenuItem`, `BreadcrumbList` 구조화 데이터를 제공합니다.
- 메뉴 가격이 실제 숫자와 통화로 존재할 때만 `Offer`와 snapshot 가격 정보를 제공합니다. 표시용 빈 가격은 `0`으로 변환하지 않습니다.
- 다른 메뉴 SEO 링크는 첫 조회 페이지로 고정하며 무한스크롤 추가 페이지가 head를 다시 만들지 않습니다.
- 직접 진입한 정적 문서는 API loading 또는 일시적인 5xx 동안 `noindex, follow` 정책을 유지하고, API 성공 후 실제 메뉴 데이터로 교체합니다. 확인된 404는 `noindex, nofollow`로 전환합니다.
- 상세 설계는 `docs/architecture/seo.md`를 따릅니다.

## SEO 오류 구분 (HASHI-152, 2026-12-01)

- 선택 메뉴와 식당의 필수 API 성공 시 canonical·MenuItem·BreadcrumbList를 등록한다. 추가 메뉴 목록 실패는 기존 부분 오류 UI를 유지한다.
- 잘못된 param·식당 404는 NotFoundPage다. 확인된 메뉴 404·성공 응답의 빈 메뉴는 메뉴 없음 UI와 noindex/nofollow metadata를 표시하고 식당 정보·탐색·예약 액션을 유지한다. 메뉴 503·네트워크 오류는 메뉴 영역 재시도로 처리하며 기존 정적 SEO head를 보존한다.
- 지도 복귀, 저장/공유, 사진 수, lazy list와 현재 HDS Header API를 유지한다.
- Verification: 메뉴 재시도·기존 robots 보존, 메뉴 404의 액션 유지·비색인 metadata 및 성공·추가 조회 회귀 테스트.

- 초기 SEO 범위에서 메뉴 상세를 sitemap에서 제외한다. 유효한 메뉴 ID만 비색인 HTML로 생성하여 기존 직접 접근과 잘못된 ID의 HTTP 404 계약을 유지한다.

- SeoProvider는 유효한 메뉴의 비색인 metadata도 초기 로딩과 같은 경로 재조회 실패 시 보존한다. 다른 경로 이동이나 확인된 404는 이 보존을 해제한다.
