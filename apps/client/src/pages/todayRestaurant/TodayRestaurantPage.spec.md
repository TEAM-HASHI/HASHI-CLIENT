# Page Spec: `TodayRestaurantPage`

## HASHI-264 리뷰 리디자인

- 공통 범위와 동작은 [RestaurantDetailPage의 HASHI-264 명세](../restaurantDetail/RestaurantDetailPage.spec.md#hashi-264-리뷰-리디자인)를 따른다.
- 오늘의 식당 전용 다시 추천·저장·예약 흐름은 유지하며 공통 리뷰·사진 뷰어를 재사용한다.

## Purpose

- 사용자가 오늘 추천된 식당의 매장 정보, 메뉴, 사진, 리뷰를 확인하고 예약하거나 다시 추천을 요청할 수 있는 모바일 웹 페이지입니다.

## 최근 본 식당 이력

- 식당 상세 진입을 기록하는 공통 기획 기준을 오늘의 식당 첫 추천과 다시 추천에도 적용한다.
- 서버 랜덤 추천 API는 조회 이력을 기록하지 않으므로, 로그인 상태에서는 추천된 식당의 기존 상세 요약 GET을 호출해 계정 이력을 기록하고 공유 목록을 갱신한다.
- 비로그인은 공통 상세 훅의 기기 기록을 재사용한다. 이력용 요약 조회 실패가 추천된 식당 화면을 가리지 않도록 한다.

## Route

- path: `/restaurants/today`
- path constant:
  - `ROUTES.todayRestaurant`
- route owner:
  - `apps/client/src/pages/todayRestaurant`
- layout:
  - `RootLayout`
- access type:
  - public
- guard:
  - none
- lazy loading:
  - `lazyPages.todayRestaurant`
- bottom navigation:
  - no
- redirect:
  - unauthenticated: none
  - authenticated guest: none
- auth status:
  - uses `useAuthStatus`: yes, action-level auth gate and authenticated saved-state query

## Requirements

- [ ] 매장 정보의 헤더 제목은 `오늘의 식당`, 나머지 탭은 현재 식당명으로 표시합니다. 일반 식당 상세와 같은 HDS `center` 헤더를 사용합니다.
- [ ] iOS 앱 큰 글자에서도 일반 식당 상세와 동일하게 헤더·탭 높이를 본문 여백과 스크롤 위치에 반영합니다.
- [ ] 랜덤 추천 응답을 식당 요약으로 사용하고 매장 정보를 조회합니다. 메뉴/리뷰는 해당 탭이 active일 때만 조회하며 초기 페이지 표시를 막지 않습니다.
- [ ] 매장 정보, 메뉴, 사진, 리뷰 탭을 같은 페이지 상태로 전환합니다.
- [ ] 사진 탭은 같은 상세 템플릿 안에서 전환하며, 일반 식당과 오늘의 식당 모두 아래 Photo Policy의 공통 기준을 따릅니다.
- [ ] 사진 UI와 count는 공개 사진 API를 사용합니다. 일반 상세·오늘의 식당·지도 상세가 공통 adapter/query/UI를 재사용하며 목데이터를 런타임에 연결하지 않습니다.
- [ ] 사진 필터 칩에는 각 분류의 공개 사진 수를 표시하고, 상단 `사진 N`은 선택한 필터와 무관한 해당 식당의 전체 공개 사진 수를 표시합니다.
- [ ] 매장 정보 탭의 `오시는 길`에서 주소 아래 Google 지도를 표시합니다.
- `GET /api/v1/restaurants/{restaurantId}/map-location`의 좌표와 출처를 사용합니다. 좌표가 없거나 만료되면 지도 영역에서만 재시도를 안내하고 주소와 나머지 상세는 유지합니다.
- 지도 SDK 재시도 후에는 새 랜덤 추천 대신 재시도 당시 식당 ID로 상세를 복원하고 스크롤 위치를 유지합니다.
- [ ] 탭바는 Header 아래에 sticky로 고정됩니다.
- [ ] 메뉴/사진/리뷰 탭 선택 시 탭바가 Header 바로 아래에 붙은 위치로 부드럽게 스크롤되어 해당 탭 콘텐츠를 초기 화면처럼 보여줍니다.
- [ ] 매장 정보 탭 선택 시 페이지 최상단으로 부드럽게 스크롤됩니다.
- [ ] 탭 선택 시 active underline은 선택된 탭으로 부드럽게 이동합니다.
- [ ] 하단 fixed bar에는 북마크와 공개 저장 수, `다시 추천 받기`, `예약하기`가 표시됩니다. 로그인 사용자의 `saved`에 따라 아이콘과 `aria-pressed`를 반영하며 접근성 이름은 `저장하기`입니다.
- [ ] 로그인 사용자가 저장하기를 누르면 컬렉션 저장 모달을 표시합니다. 컬렉션 선택 후 기존 저장 mutation으로 저장하고 저장 여부와 저장 수를 갱신합니다.
- [ ] 메뉴 카드 클릭 시 `ROUTES.restaurantMenuDetail`로 이동합니다.
- [ ] 공유 클릭 시 현재 추천된 식당 상세 링크 `/restaurants/:restaurantId`를 현재 origin 기준 absolute URL로 클립보드에 복사하고 복사 성공 Toast를 표시합니다.
- [ ] 식당명 복사 클릭 시 현재 표시 중인 한국어 식당명을 클립보드에 복사하고, 복사 아이콘과 `식당명이 복사되었어요` Toast를 표시합니다.
- [ ] 비로그인 사용자가 예약하기 또는 저장하기를 누르면 로그인 유도 바텀시트를 표시합니다.
- [ ] 로그인 사용자가 예약하기를 누르면 현재 오늘의 식당 `restaurantId`를 사용해 `ROUTES.restaurantReservationNew`로 이동합니다.
- [ ] 사진 탭의 `다시 추천 받기`는 아래 Photo Policy의 성공 시 초기화 및 실패 시 상태 유지 기준을 따르도록 구현하고 검증합니다.
- [ ] 리뷰 작성 CTA 클릭 시 비방문자 안내 모달을 열 수 있습니다.
- [ ] 리뷰 이미지 클릭 시 선택한 리뷰 이미지 목록과 선택 index를 이미지 뷰어에 전달합니다.
- [ ] route state `activeTab`이 있으면 해당 탭을 초기 선택 상태로 표시합니다.
- [ ] 웹 헤더와 앱 뒤로가기는 홈·내 리뷰 등 실제 진입 화면으로 돌아갑니다. 앱 내 이전 이력이 없는 직접 진입에서는 `ROUTES.home`으로 replace 이동합니다.
- [ ] 메뉴 목록과 리뷰 목록은 커서 기반 무한스크롤로 조회하고, 리스트 하단 sentinel 감지는 공통 `useInfiniteScrollTrigger` 훅을 사용합니다.
- [ ] 모바일 폭에서 horizontal overflow가 없어야 합니다.

## Photo Policy

- 상단 대표 이미지는 추천 요약의 `heroImages`를 `displayOrder` 오름차순으로 안정 정렬한 복사본에서 최대 10장을 표시합니다. `image.status=READY`는 `defaultSource.url`, asset이 없으면 `legacyUrl`을 사용합니다. PROCESSING/FAILED는 legacy URL로 되돌리지 않고 대체 이미지 슬롯을 유지합니다. wrapper 목록이 없거나 비어 있으면 기존 `imageUrls`를 사용합니다.
- 1~5장은 실제 개수, 6~10장은 점 6개를 표시하며, 이미지가 없으면 대체 이미지 1개만 표시하고 점은 숨깁니다.
- 대표 이미지의 활성 점은 사용자 합의로 1~6번째 사진은 같은 순번의 점을 활성화하고, 7~10번째 사진은 6번째 점을 유지합니다. 이는 대표 이미지 원문에 명시된 정책이 아닌 구현 결정으로 기획 확인 대상입니다. 사진 탭의 전체 사진 6구간 분할 정책과 공통 Carousel 기본 정책은 변경하지 않습니다.

- 기준: 기획팀 확인 및 HASHI-PLAN `3ac2f435225b558fb2b636fd74fe42e35654f18f`.
- 공통 원문: [RESTAURANT_PHOTO](https://github.com/TEAM-HASHI/HASHI-PLAN/blob/3ac2f435225b558fb2b636fd74fe42e35654f18f/02_PRODUCT_SPEC/SPRINT2/REDESIGN/RESTAURANT_PHOTO/RESTAURANT_PHOTO.md).
- 오늘의 식당 원문: [RES_TODAY_RESTAURANT_PHOTOS](https://github.com/TEAM-HASHI/HASHI-PLAN/blob/3ac2f435225b558fb2b636fd74fe42e35654f18f/02_PRODUCT_SPEC/SPRINT2/REDESIGN/RES_TODAY_RESTAURANT_PHOTOS/RES_TODAY_RESTAURANT_PHOTOS.md).
- 현재 구현: `RestaurantPhotoSection`에 실제 사진 API 기반 필터, 2열 목록, 커서 추가 조회, 상태 처리와 사진 전용 뷰어를 연결합니다. 뷰어는 같은 필터의 목록을 재사용하며 HDS Dialog로 중첩 상세 시트와 포커스/닫기 동작을 조정합니다.
- 디자인 기준: [사진 목록 및 뷰어](https://www.figma.com/design/UHaom01PvoRx2wRCYa1kS1/Hashi.kr?node-id=7573-79532). Figma의 구 필터명 대신 확정된 기획 필터와 개수 정책을 적용합니다.
- 기존 예시 목데이터는 테스트 fixture로만 남기고 데이터 공급은 개발·운영 모두 `getRestaurantPhotos`로 연결합니다.
- READY asset의 `defaultSource.url/width/height`를 사용합니다. asset이 없는 legacy 사진만 `imageUrl`을 사용하고, 크기 정보가 없으면 이미지 자연 비율로 표시합니다. 처리 중/실패 asset은 legacy URL로 되돌리지 않고 공통 fallback으로 표시합니다.
- 데이터 공급 선택은 `api/restaurantPhotoSource.ts`에서 담당하고 화면 훅은 공급자의 활성 여부와 조회 인터페이스만 사용합니다.
- 사진 탭의 확대율은 현재 구현에서 두 번 탭 2배·최대 4배를 사용합니다. 이 배율 자체는 기획명세에 확정된 값이 아닙니다. 로딩·오류·재시도는 아래 상태 정책을 따릅니다.
- 기본 필터는 `전체`이며, `전체 / 대표사진 / 메뉴사진 / 리뷰사진` 칩과 각 분류의 공개 사진 수를 한 줄 가로 스크롤로 표시합니다. 동영상은 이번 스프린트에서 제외합니다.
- 대표사진과 메뉴사진은 식당 등록 순서, 공개 리뷰의 첨부 사진은 최신 리뷰 순서로 표시합니다.
- 전체 목록의 원본 중복 제거와 대표사진/리뷰사진 교차 정렬은 서버가 수행합니다. 클라이언트는 서버 순서를 유지하고, 페이지 사이에 재등장한 `photoId`만 중복 제거합니다. `counts.all`은 분류별 수를 더해 만들지 않습니다.
- 사진은 원본 비율을 유지하는 2열 masonry로 표시하고 최초 및 추가 조회는 각각 20장씩 수행합니다.
- 필터 변경 시 이전 목록과 스크롤을 초기화하고 첫 20장을 조회합니다. 리뷰 작성 후 돌아오면 목록을 갱신합니다.
- 대표·메뉴 사진은 선택한 사진부터 이미지 중심 뷰어로 열고, 현재 필터의 사진을 좌우로 탐색합니다.
- 사진 탭과 리뷰 카드의 리뷰 사진은 선택한 사진부터 같은 리뷰의 전체 사진과 작성자·별점·작성일·본문·키워드를 표시합니다.
- 사진·리뷰 상세보기 모두 사진이 2장 이상일 때만 위치 점을 표시하고, 1장일 때는 숨깁니다.
- 두 뷰어 모두 두 번 탭 또는 핀치로 확대할 수 있습니다. 원래 크기로 돌아오면 사진 전환을 재개하고, 닫으면 선택 전 목록과 스크롤을 유지합니다.
- 로딩, 빈 결과, 최초 조회 실패, 추가 조회 실패를 구분합니다. 빈 결과와 오류에서도 필터를 유지하고, 빈 상태의 시각 디자인은 디자인 기준을 확인해 적용합니다.
- 네트워크·타임아웃·5xx는 자동으로 한 번 재시도하고 4xx는 반복하지 않습니다. 최초 조회 실패는 사진 영역에 오류와 재시도 버튼을, 추가 조회 실패는 기존 목록을 유지한 채 하단에 오류와 재시도 버튼을 표시합니다.
- 개별 이미지 로드 실패는 공통 기본 이미지로 대체합니다. 삭제되거나 숨겨진 리뷰 사진은 제외하고 대표사진 및 메뉴사진 변경은 다음 조회에 반영합니다.
- 오늘의 식당 전용 차이는 하단 `다시 추천 받기`입니다. 어느 탭에서 재추천하더라도 성공하면 새 식당의 매장 정보 탭으로 이동하고 전체 필터, 첫 페이지, 뷰어 닫힘 상태로 초기화합니다. 요청 중 중복 선택을 막고 실패 시 현재 식당, 목록, 필터, 스크롤을 유지합니다.

## Data Dependencies

### Query

- query: random restaurant recommendation
- endpoint: `GET /api/v1/restaurants/recommendations/random`
- enabled condition: page mounted
- request params:
  - query: optional `excludeRestaurantId`
- loading state: 추천 요약/매장 정보 준비 전 page `LoadingScreen`
- error state: 404는 `NotFoundPage`, 나머지는 ErrorBoundary; 현재 추천 query는 전역 retry 정책 사용
- empty state: 필수 추천 요약이 없으면 API adapter에서 조회 실패 처리
- refetch condition: page remount 또는 다시 추천 받기

- summary source: 최초 진입은 랜덤 추천 응답을 사용한다. 컬렉션 생성·메뉴 상세에서 돌아와 기존 식당 ID가 있으면 해당 `/summary`를 조회하며 랜덤 추천은 호출하지 않는다.
- response data: `restaurantId`, `name`, `localName`, `rating`, `reviewCount`, `summary`, `address`, `imageUrls`, `heroImages`, `reservationFee`

- query: restaurant store information
- endpoint: `GET /api/v1/restaurants/{restaurantId}/store-information`
- enabled condition: today restaurant id exists
- request params:
  - path: `restaurantId`
- response data:
  - `description`, `businessHours`, `priceRange`
- loading state: 추천 요약/매장 정보 준비 전 page `LoadingScreen`
- error state: 자동 재시도 없음; 현재 404는 `NotFoundPage`, 나머지는 ErrorBoundary
- empty state: 필수 응답 누락은 조회 실패로 처리하고 설명/영업시간/가격은 mapper fallback 적용
- refetch condition: restaurantId 변경

- query: restaurant menus infinite
- endpoint: `GET /api/v1/restaurants/{restaurantId}/menus`
- enabled condition: 유효한 추천 식당 ID이고 메뉴 탭이 active
- request params:
  - path: `restaurantId`
  - query: `cursor`, `size`
- response data:
  - `content`, `nextCursor`, `hasNext`
- loading state: 최초 조회는 메뉴 영역에 스켈레톤을 표시하고, 추가 조회 중에는 기존 목록을 유지합니다.
- error state: 최초 실패는 메뉴 영역 재시도, 추가 조회 실패는 기존 목록 유지 및 실패한 cursor 재시도
- empty state: 메뉴가 없으면 shared `ListEmptyState`로 `메뉴 리스트를 준비중이에요.` 문구 표시
- refetch condition: restaurantId 변경
- pagination:
  - `getNextPageParam`: `hasNext`가 true이면 `nextCursor`
  - next page trigger: 메뉴 탭이 active일 때 공통 `useInfiniteScrollTrigger` sentinel intersect

- query: restaurant reviews infinite
- endpoint: `GET /api/v1/restaurants/{restaurantId}/reviews`
- response data:
  - `averageRating`, `reviewCount`, `ratingDistribution`, `content`, `nextCursor`, `hasNext`
- enabled condition: 유효한 추천 식당 ID이고 리뷰 탭이 active
- request params:
  - path `restaurantId`, query `sort`, `cursor`, `size`
- loading state: 리뷰 목록 조회 또는 정렬 변경 중에는 리뷰 목록 영역에만 `RestaurantReviewListSkeleton` 표시
- error state: 최초 실패는 리뷰 영역 재시도, 추가 조회 실패는 기존 목록 유지 및 실패한 cursor 재시도
- sort: 새 정렬 첫 페이지 조회 성공 시 선택 정렬/목록을 전환하며 실패 시 기존 정렬/목록을 유지하고 Toast 표시
- re-entry: 메뉴 상세에서 리뷰 탭으로 돌아와도 기존 페이지 캐시를 초기화하고 최신순 첫 페이지부터 조회
- empty state: 리뷰가 없으면 shared `ListEmptyState`로 `작성된 리뷰가 없습니다.` 문구 표시
- rating distribution: API `ratingDistribution`의 `five`, `four`, `three`, `two`, `one` count를 `reviewCount` 기준 비율로 변환해 별점 막대 너비에 반영
- refetch condition: restaurantId 또는 sort 변경
- pagination:
  - `getNextPageParam`: `hasNext`가 true이면 `nextCursor`
  - next page trigger: 공통 `useInfiniteScrollTrigger` sentinel intersect

- query: restaurant photos
- endpoint: 공개 `GET /api/v1/restaurants/{restaurantId}/photos`
- request: `filter=ALL|REPRESENTATIVE|MENU|REVIEW`, optional opaque `cursor`; 서버가 20장씩 반환하므로 `size`는 전송하지 않음
- response: `photos`, `counts`, `totalCount`, `hasNext`, `nextCursor`; 유효한 ID/filter/count/cursor 계약 검사 후 view model로 변환
- enabled: 유효한 식당 ID이면 count query, 사진 탭 active이면 infinite query 실행
- data source: `RestaurantPhotoSource` 내부 인터페이스를 `getRestaurantPhotos` 실제 API adapter로 구현
- query keys: source/restaurant ID를 공유하고 finite counts와 infinite filter/revision을 분리; 필터 변경은 새 revision으로 첫 페이지부터 시작, AbortSignal 전달
- pagination: 최초 및 추가 조회 각각 20장, `hasNext`이면 opaque `nextCursor`, 필터 변경 시 목록과 스크롤 초기화
- loading/empty/error: Photo Policy 기준으로 구분하며 공통 빈 상태·버튼·이미지 fallback 재사용
- count: `counts.all/representative/menu/review` 서버 값 유지; 상단 사진 N은 필터와 무관하게 all 사용

- 리뷰 사진 상세는 일반 식당 상세와 같은 API·사진 ID·선택 인덱스 정책을 사용합니다. 재추천 성공 시 기존 식당의 뷰어를 닫습니다.

- query: restaurant save summary (`useRestaurantSaveSummary`)
- endpoints: 공개 `GET /api/v1/restaurants/save-counts`, 로그인 전용 `GET /api/v1/users/me/restaurant-saves`; query `restaurantIds`
- enabled condition: 유효한 추천 식당 ID; saved-state query는 로그인 시에만 실행
- cache: count는 식당 ID, saved는 식당 ID + `sessionVersion`으로 분리하며 로그아웃/세션 전환 시 이전 saved 응답을 재사용하지 않음
- fallback: count 미확인/실패 시 숫자를 숨기고 saved는 false; 임의의 `0`을 만들지 않음

### Mutation

- client mutation: 다시 추천 받기 (`GET /api/v1/restaurants/recommendations/random`, 서버 쓰기 아님)
- request data: 현재 식당 `excludeRestaurantId`
- submit enabled condition: 요청 중 중복 실행 방지
- success handling: 추천 요약 교체 후 항상 매장 정보 탭으로 이동하고 상세 상태 초기화
- failure handling: 현재 추천 식당·탭·목록·스크롤을 유지하고 오류 토스트를 표시한다. 최초 조회 오류와 구분한다.
- 저장 mutation은 기존 컬렉션 저장 모달에서 처리

## State

- local state:
  - active tab
  - auth gate bottom sheet open/closed
  - review image viewer open/closed
  - review image viewer image urls and initial index
  - review unavailable modal open/closed
- form state: none
- URL state: none
- server state:
  - today restaurant id
  - restaurant summary
  - restaurant store information
  - restaurant menus infinite pages
  - restaurant reviews infinite pages
  - restaurant photos: 실제 공개 사진 목록 infinite pages 및 count query
- derived state:
  - bottom bar variant from page variant
  - `RestaurantMainResponse` + `RestaurantStoreInformationResponse` + menu/review pages to `RestaurantDetail`
  - public save count and session-scoped authenticated saved state

## UI Structure

페이지는 추천 조회·다시 추천·오류 처리를 담당하고 `content`와 `actions`를 공통 템플릿에 전달한다.
탭·이미지 뷰어·작성 불가 모달 상태는 `useRestaurantDetailContent`가 관리하며, 인증 안내와 액션 연결은 `useRestaurantDetailActions` 및 템플릿이 공유한다.

```text
TodayRestaurantPage
  RestaurantDetailTemplate variant="today"
    Header
    Hero
    Restaurant summary
    Sticky Tabs
    Active Tab Section
      RestaurantInfoSection
        Address + RestaurantLocationMap
      RestaurantMenuListSection
      RestaurantPhotoSection
        RestaurantPhotoViewer
          RestaurantPhotoZoomImage
      RestaurantReviewSection
    ReviewImageViewer
    ReviewUnavailableModal
    RestaurantBottomBar
    AuthGateBottomSheet
```

## Component Mapping

- HDS component:
  - `Header`
  - `IconButton`
  - `Tabs`
  - `Button`
  - `Toast`
  - `Dialog`
  - `StarRating`
  - `Carousel`
  - `ExpandableText`
  - `Chip`
  - `Badge`
- app shared component:
  - `BottomActionBar`
  - `ShareIconButton`
  - `ListEmptyState`
- feature component:
  - `RestaurantDetailTemplate`
  - `RestaurantDetailHero`
  - `RestaurantDetailTabs`
  - `RestaurantInfoSection`
  - `RestaurantMenuListSection`
  - `RestaurantPhotoSection`
  - `RestaurantPhotoViewer`
  - `RestaurantPhotoZoomImage`
  - `RestaurantReviewSection`
  - `RestaurantBottomBar`
  - `ReviewImageViewer`
  - `ReviewUnavailableModal`
- feature api/query:
  - `getRandomRestaurantRecommendation`
  - `getRestaurantStoreInformation`
  - `getRestaurantMenus`
  - `getRestaurantReviews`
  - `useRestaurantSaveSummary`
  - restaurant detail view model mapper
- shared hook:
  - `useInfiniteScrollTrigger`
- icon:
  - `BackIcon`, `SaveBlankIcon`, `LocationIcon`, `ClockIcon`, `MoneyIcon`, `PencilIcon`, `CloseSmallIcon`

## Navigation

- entry:
  - `/restaurants/today`
- links:
  - `/restaurants/:restaurantId/menus/:menuId`
  - `/restaurants/:restaurantId/reservations/new`
- route params:
  - none
- search params:
  - none
- back behavior:
  - return to the previous in-app history entry, or replace with `ROUTES.home` on direct entry
- auth redirect:
  - none

## Implementation Notes

- `TodayRestaurantPage`와 `RestaurantDetailPage`는 같은 상세 템플릿을 사용하므로 API 함수, query hook, 응답-to-UI mapper는 `features/restaurantDetail`에 둡니다.
- 오늘의 식당 페이지는 URL에 `restaurantId`가 없으므로 예약하기/메뉴 상세 이동에는 조회된 오늘의 식당 `restaurantId`를 사용합니다.
- 오늘의 식당 진입 시 `excludeRestaurantId` 없이 랜덤 추천 API를 호출하고, 다시 추천 받기 시 현재 식당 `restaurantId`를 `excludeRestaurantId`로 전달합니다.
- 저장 수와 저장 여부는 읽기 API를 사용하며 컬렉션 저장 성공 후 기존 mutation에서 조회 캐시를 갱신합니다.
- 메뉴 `listImage`/`detailImage`, 리뷰 `reviewerProfileImage`는 READY `defaultSource.url`만 사용합니다. asset이 없을 때만 기존 URL을 사용하고 처리 중/실패 asset은 fallback 표시합니다.
- 서버에 last-order 필드가 없으므로 `lastOrderTime`은 optional이며 `closeTime`으로 생성하지 않습니다. 현재 UI는 이 필드를 소비하지 않습니다.

## HASHI-284 메뉴 리디자인

- 메뉴 UI와 서버 원화 환산·환율 안내·대표 배지의 공통 계약은 [메뉴 상세 명세](../restaurantMenuDetail/RestaurantMenuDetailPage.spec.md#hashi-284-메뉴-리디자인)를 따른다. 기존 조회·권한·저장·예약·탭별 상태 계약은 유지한다.
- 메뉴·리뷰 목록의 최초 로딩은 스켈레톤으로 표시하고, 추가 조회 중에는 기존 목록을 유지한다.

## Verification

- [ ] `pnpm --filter @hashi/client lint`
- [ ] `pnpm --filter @hashi/client typecheck`
- [ ] `pnpm --filter @hashi/client build`
- [ ] `pnpm --filter @hashi/client test`
- [ ] `/restaurants/today` 직접 접근 확인
- [ ] 탭 전환, 리뷰 더보기, 리뷰 이미지 뷰어, 안내 모달, fixed bottom bar 확인
- [ ] 사진 필터별 개수 및 필터와 무관한 상단 전체 개수 확인
- [ ] 사진 2열 원본 비율, 20장 추가 조회, 필터 변경 시 목록 및 스크롤 초기화 확인
- [ ] 사진 뷰어 선택 위치, 확대, 스와이프, 인디케이터 및 닫기 후 위치 복원 확인
- [ ] 사진 로딩, 빈 결과, 최초 및 추가 조회 재시도, 개별 이미지 실패 상태 확인
- [ ] 운영 빌드에는 목데이터와 가짜 사진 count가 연결되지 않는지 확인
- [ ] 사진 탭 재추천 성공 시 필터 및 목록 초기화, 실패 시 기존 상태 유지 확인

## 리뷰 차단·신고

- HASHI-262·263에서 공통 리뷰 목록의 더보기 메뉴, 차단 확인 모달, 리뷰 신고 화면을 연결한다. 비회원이 액션을 선택하면 로그인 유도 바텀시트를 사용한다.
- 로그인 복귀 경로에 `reviewRestaurantId`를 포함한다. 로그인 후 해당 식당의 리뷰 탭을 다시 연다. 차단·신고 요청은 자동으로 전송하지 않는다.
- `GET /api/v1/restaurants/{restaurantId}/reviews`의 `mine`이면 더보기 메뉴를 숨기고, `reported`이면 신고 선택 시 토스트를 표시한다. 리뷰·사진 조회 캐시는 인증 세션별로 분리한다.
- `POST /api/v1/reviews/{reviewId}/author-blocks`가 성공하면 같은 식당의 모든 정렬 목록에서 `hiddenReviewIds`를 제거한다. 다른 식당의 리뷰와 사진 탭 캐시를 초기화해 다음 조회에서 서버의 양방향 차단 필터를 적용한다.
