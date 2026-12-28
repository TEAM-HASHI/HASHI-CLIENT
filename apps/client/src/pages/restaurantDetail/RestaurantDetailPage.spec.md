# Page Spec: `RestaurantDetailPage`

## HASHI-264 리뷰 리디자인

- 리뷰 목록의 최초·추가 조회는 기존 cursor 흐름으로 5개씩 요청하며 정렬 변경·재시도에도 같은 조회 개수를 유지한다.

- 기준: [Figma 리뷰·사진 구역](https://www.figma.com/design/UHaom01PvoRx2wRCYa1kS1/Hashi.kr?node-id=11720-78167)의 리뷰 목록·작성 안내 모달과 사진 상세보기. 신고·차단의 신규 구현은 제외한다.
- 기획 기준: `HASHI-PLAN`의 `RESTAURANT_REVIEW`, `RES_TODAY_RESTAURANT_REVIEW`, `RESTAURANT_PHOTO`. 2026-12-01 원격 main `3ac2f43`을 확인했다.
- 작성 안내 모달은 기존 작성 가능 여부 판정을 유지한다. `확인`, 바깥 영역, Escape로 닫을 수 있다.
- 리뷰 카드에서 연 사진 상세에는 이미 조회한 작성자·별점·작성일·본문·키워드를 함께 표시한다. 긴 본문의 더보기·접기, 사진 전환, 배경 스크롤 잠금과 닫은 뒤 포커스 복귀를 유지한다.
- 리뷰 카드 사진 뷰어는 기존 사진 탭의 확대 컴포넌트를 재사용해 두 번 탭·핀치 확대와 축소를 지원한다. 확대 중에는 사진을 이동하고, 원래 크기로 돌아오면 좌우 사진 전환을 재개한다. 사진 전환·닫기 후 재진입 시 확대 상태를 초기화한다.
- 리뷰 사진이 2~5장이면 실제 개수, 6장 이상이면 전체 사진을 6구간으로 나눈 점 6개로 현재 위치를 표시한다. 1장일 때는 기존 리뷰 뷰어처럼 점을 숨긴다.
- 일반 식당·오늘의 식당·지도 상세는 공통 리뷰 뷰어를 사용한다. 기존 승인대로 `매장 정보 / 메뉴 / 사진 / 리뷰` 4개 탭을 유지한다.

## Purpose

- 사용자가 특정 식당의 매장 정보, 메뉴, 사진, 리뷰를 확인하고 예약할 수 있는 모바일 웹 식당 상세 페이지입니다.

## Route

- path: `/restaurants/:restaurantId`
- path constant:
  - `ROUTES.restaurantDetail`
- route owner:
  - `apps/client/src/pages/restaurantDetail`
- layout:
  - `RootLayout`
- access type:
  - public
- guard:
  - none
- lazy loading:
  - `lazyPages.restaurantDetail`
- bottom navigation:
  - no
- redirect:
  - unauthenticated: none
  - authenticated guest: none
- auth status:
  - uses `useAuthStatus`: yes, action-level auth gate and authenticated saved-state query

## Requirements

- [ ] 매장 정보 탭의 헤더에는 `식당 상세 정보`를 표시합니다. 공통 상세 헤더는 HDS `center`(기본 75px, Sub Header 1) 변형을 사용합니다. iOS 앱 큰 글자에서는 제목이 줄바꿈되고 실측한 헤더·탭 높이를 본문 여백과 스크롤 위치에 반영합니다.
- [ ] 유효한 `restaurantId`로 요약과 매장 정보를 먼저 조회합니다. 메뉴/리뷰는 해당 탭이 active일 때만 조회하며 초기 페이지 표시를 막지 않습니다.
- [ ] 잘못된 ID 또는 초기 요약/매장 정보 조회 실패는 `NotFoundPage`로 표시하며 두 critical query는 자동 재시도하지 않습니다.
- [ ] 매장 정보, 메뉴, 사진, 리뷰 탭을 같은 페이지 상태로 전환합니다.
- [ ] 사진 탭은 같은 상세 템플릿 안에서 전환하며, 일반 식당과 오늘의 식당 모두 아래 Photo Policy의 공통 기준을 따릅니다.
- [ ] 사진 UI와 count는 공개 사진 API를 사용합니다. 일반 상세·오늘의 식당·지도 상세가 공통 adapter/query/UI를 재사용하며 목데이터를 런타임에 연결하지 않습니다.
- [ ] 사진 필터 칩에는 각 분류의 공개 사진 수를 표시하고, 상단 `사진 N`은 선택한 필터와 무관한 해당 식당의 전체 공개 사진 수를 표시합니다.
- [ ] 매장 정보 탭의 `오시는 길`에서 주소 아래 Google 지도를 표시합니다.
- `GET /api/v1/restaurants/{restaurantId}/map-location`의 좌표와 출처를 사용합니다. 좌표가 없거나 만료되면 지도 영역에서만 재시도를 안내하고 주소와 나머지 상세는 유지합니다.
- 작은 지도는 일반 상세와 오늘의 식당에만 표시하고 지도 페이지의 상세 바텀시트에는 표시하지 않습니다. SDK 로딩·인증 실패 시 오류 안내를 표시하며, SDK 재시도에 필요한 새로고침 전 현재 식당과 스크롤을 기록하고 복원합니다.
- [ ] 탭바는 Header 아래에 sticky로 고정됩니다.
- [ ] 메뉴/사진/리뷰 탭 선택 시 탭바가 Header 바로 아래에 붙은 위치로 부드럽게 스크롤되어 해당 탭 콘텐츠를 초기 화면처럼 보여줍니다.
- [ ] 매장 정보 탭 선택 시 페이지 최상단으로 부드럽게 스크롤됩니다.
- [ ] 탭 선택 시 active underline은 선택된 탭으로 부드럽게 이동합니다.
- [ ] 하단 fixed bar에는 북마크와 공개 저장 수, `예약하기`가 표시됩니다. 로그인 사용자의 `saved`에 따라 아이콘과 `aria-pressed`를 반영하며 접근성 이름은 `저장하기`입니다.
- [ ] 로그인 사용자가 저장하기를 누르면 컬렉션 저장 모달을 표시합니다. 컬렉션 선택 후 기존 저장 mutation으로 저장하고 저장 여부와 저장 수를 갱신합니다.
- [ ] 식당 상세 페이지에는 `다시 추천 받기` 버튼이 없습니다.
- [ ] 메뉴 카드 클릭 시 `ROUTES.restaurantMenuDetail`로 이동합니다.
- [ ] 공유 클릭 시 `ROUTES.restaurantDetail` 기준 식당 상세 링크를 현재 origin 기준 absolute URL로 클립보드에 복사하고 복사 성공 Toast를 표시합니다.
- [ ] 식당명 복사 클릭 시 현재 표시 중인 한국어 식당명을 클립보드에 복사하고, 복사 아이콘과 `식당명이 복사되었어요` Toast를 표시합니다.
- [ ] 비로그인 사용자가 예약하기 또는 저장하기를 누르면 로그인 유도 바텀시트를 표시합니다.
- [ ] 로그인 사용자가 예약하기를 누르면 `ROUTES.restaurantReservationNew`로 이동합니다.
- [ ] 리뷰 작성 CTA 클릭 시 비방문자 안내 모달을 열 수 있습니다.
- [ ] 리뷰 이미지 클릭 시 선택한 리뷰 이미지 목록과 선택 index를 이미지 뷰어에 전달합니다.
- [ ] route state `activeTab`이 있으면 해당 탭을 초기 선택 상태로 표시합니다.
- [ ] 메뉴 상세에서 돌아오면 일회성 복원 키로 메뉴 탭과 직전 목록 위치를 복원합니다. 다른 화면에서 다시 돌아오거나 페이지를 새로고침할 때는 소비한 메뉴 복원 정보가 적용되지 않습니다.
- [ ] 직접 진입 상태에서 뒤로가기를 누르면 `ROUTES.home`으로 replace 이동합니다.
- [ ] 메뉴 목록과 리뷰 목록은 커서 기반 무한스크롤로 조회하고, 리스트 하단 sentinel 감지는 공통 `useInfiniteScrollTrigger` 훅을 사용합니다.
- [ ] 모바일 폭에서 horizontal overflow가 없어야 합니다.

## Photo Policy

- 상단 대표 이미지는 `summary.heroImages`를 `displayOrder` 오름차순으로 안정 정렬한 복사본에서 최대 10장을 표시합니다. `image.status=READY`는 `defaultSource.url`, asset이 없으면 `legacyUrl`을 사용합니다. PROCESSING/FAILED는 legacy URL로 되돌리지 않고 대체 이미지 슬롯을 유지합니다. wrapper 목록이 없거나 비어 있으면 기존 `imageUrls`를 사용합니다.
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
- 일반 식당 사진 화면에는 `다시 추천 받기`가 없으며, 공통 사진 정책 자체는 오늘의 식당과 동일합니다.

## Data Dependencies

### Query

- query: restaurant summary
- endpoint: `GET /api/v1/restaurants/{restaurantId}/summary`
- enabled condition: route param `restaurantId` is valid number
- request params:
  - path: `restaurantId`
- response data:
  - `restaurantId`, `name`, `localName`, `rating`, `reviewCount`, `summary`, `address`, `thumbnailUrl`, `thumbnailImage`, `imageUrls`, `heroImages`, `reservationFee`
- loading state: 요약/매장 정보 준비 전 page `LoadingScreen`
- error state: 기존 `BottomNavigationLayout`으로 감싼 `NotFoundPage`로 하단 탐색을 유지하며, 자동 재시도 없음
- empty state: 필수 요약 데이터가 없으면 `NotFoundPage`
- refetch condition: route param `restaurantId` 변경

- query: restaurant store information
- endpoint: `GET /api/v1/restaurants/{restaurantId}/store-information`
- enabled condition: route param `restaurantId` is valid number
- request params:
  - path: `restaurantId`
- response data:
  - `description`, `businessHours`, `priceRange`
- loading state: 요약/매장 정보 준비 전 page `LoadingScreen`
- error state: 기존 `BottomNavigationLayout`으로 감싼 `NotFoundPage`로 하단 탐색을 유지하며, 자동 재시도 없음
- empty state: 필수 응답 누락은 조회 실패로 처리하고 설명/영업시간/가격은 mapper fallback 적용
- refetch condition: route param `restaurantId` 변경

- query: restaurant menus infinite
- endpoint: `GET /api/v1/restaurants/{restaurantId}/menus`
- enabled condition: 유효한 `restaurantId`이고 메뉴 탭이 active
- request params:
  - path: `restaurantId`
  - query: `cursor`, `size`
- response data:
  - `content`, `nextCursor`, `hasNext`
- loading state: 최초 조회는 메뉴 영역에 스켈레톤을 표시하고, 추가 조회 중에는 기존 목록을 유지합니다.
- error state: 최초 실패는 메뉴 영역 재시도, 추가 조회 실패는 기존 목록 유지 및 실패한 cursor 재시도
- empty state: 메뉴가 없으면 shared `ListEmptyState`로 `아직 등록된 메뉴가 없어요.` 문구 표시
- refetch condition: route param `restaurantId` 변경
- pagination:
  - `getNextPageParam`: `hasNext`가 true이면 `nextCursor`
  - next page trigger: 메뉴 탭이 active일 때 공통 `useInfiniteScrollTrigger` sentinel intersect

- query: restaurant reviews infinite
- endpoint: `GET /api/v1/restaurants/{restaurantId}/reviews`
- response data:
  - `averageRating`, `reviewCount`, `ratingDistribution`, `content`, `nextCursor`, `hasNext`
- enabled condition: 유효한 `restaurantId`이고 리뷰 탭이 active
- request params:
  - path `restaurantId`, query `sort`, `cursor`, `size`
- loading state: 리뷰 목록 조회 또는 정렬 변경 중에는 리뷰 목록 영역에만 `RestaurantReviewListSkeleton` 표시
- error state: 최초 실패는 리뷰 영역 재시도, 추가 조회 실패는 기존 목록 유지 및 실패한 cursor 재시도
- sort: 새 정렬 첫 페이지 조회 성공 시 선택 정렬/목록을 전환하며 실패 시 기존 정렬/목록을 유지하고 Toast 표시
- re-entry: 메뉴 상세에서 리뷰 탭으로 돌아와도 기존 페이지 캐시를 초기화하고 최신순 첫 페이지부터 조회
- empty state: 리뷰가 없으면 shared `ListEmptyState`로 `작성된 리뷰가 없습니다.` 문구 표시
- rating distribution: API `ratingDistribution`의 `five`, `four`, `three`, `two`, `one` count를 `reviewCount` 기준 비율로 변환해 별점 막대 너비에 반영
- refetch condition: route param `restaurantId` 또는 sort 변경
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
- count: `counts.all/representative/menu/review` 서버 값 유지; 상단 사진 N은 필터와 무관하게 all 사용. 개수 조회와 마지막 목록 페이지 응답 중 더 최근에 갱신된 개수를 표시합니다.

- 리뷰 사진 상세: 사진 탭의 `reviewId`·`reviewImageId` 또는 리뷰 카드의 `reviewId`·`previewImages[].reviewImageId`로 `GET /api/v1/restaurants/{restaurantId}/reviews/{reviewId}/photos`를 호출합니다. 선택 ID는 `selectedReviewImageId`로 보내고, 응답의 `selectedIndex`와 `photos` 순서를 사용합니다. 다른 사진을 선택하면 이전 리뷰 사진 요청을 취소하고 마지막 선택만 표시합니다. 상세 조회가 404이면 토스트로 더 이상 볼 수 없는 사진임을 안내하고, 스크롤을 초기화하지 않은 채 사진 목록·개수와 리뷰 목록을 갱신합니다. 개별 사진 URL이 없으면 사진 슬롯에 공통 기본 이미지를 표시합니다.

- query: restaurant save summary (`useRestaurantSaveSummary`)
- endpoints: 공개 `GET /api/v1/restaurants/save-counts`, 로그인 전용 `GET /api/v1/users/me/restaurant-saves`; query `restaurantIds`
- enabled condition: 유효한 식당 ID; saved-state query는 로그인 시에만 실행
- cache: count는 식당 ID, saved는 식당 ID + `sessionVersion`으로 분리하며 로그아웃/세션 전환 시 이전 saved 응답을 재사용하지 않음
- fallback: count 미확인/실패 시 숫자를 숨기고 saved는 false; 임의의 `0`을 만들지 않음

### Mutation

- 페이지에서 별도 저장 mutation을 만들지 않고 기존 컬렉션 저장 모달의 mutation을 재사용한다.
- 저장 성공 시 기존 저장 여부·저장 수 조회 캐시를 갱신하며, 실패 시 모달과 현재 식당 상태를 유지한다.

## State

- local state:
  - active tab
  - auth gate bottom sheet open/closed
  - review image viewer open/closed
  - review image viewer image urls and initial index
  - review unavailable modal open/closed
- form state: none
- URL state:
  - `restaurantId`
- server state:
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

페이지는 조회·오류·진입 경로를 담당하고 `content`와 `actions`를 공통 템플릿에 전달한다.

일반 상세·오늘의 식당·지도 확장 상세는 `RestaurantDetailBody`의 탭 UI와 본문 표시를 공유한다. 컨테이너에 따른 고정 방식·헤더 높이·스크롤 대상만 호출부에서 연결하며, 탭 아래 별도 디자인 분기는 두지 않는다. 저장·예약 하단 영역과 리뷰 이미지 Dialog도 같은 feature 컴포넌트를 사용한다.
탭·이미지 뷰어·작성 불가 모달 상태는 `useRestaurantDetailContent`가 관리하며, 인증 안내와 액션 연결은 `useRestaurantDetailActions` 및 템플릿이 공유한다.

```text
RestaurantDetailPage
  RestaurantDetailTemplate variant="detail"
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
  - `getRestaurantSummary`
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
  - `/restaurants/:restaurantId`
- links:
  - `/restaurants/:restaurantId/menus/:menuId`
  - `/restaurants/:restaurantId/reservations/new`
- route params:
  - `restaurantId`
- search params:
  - none
- back behavior:
  - uses history when available, otherwise replaces to `ROUTES.home`
- auth redirect:
  - none

## Implementation Notes

- `TodayRestaurantPage`와 `RestaurantDetailPage`는 같은 상세 템플릿을 사용하므로 API 함수, query hook, 응답-to-UI mapper는 `features/restaurantDetail`에 둡니다.
- route param `restaurantId`는 숫자로 변환/검증한 뒤 query key와 request path에 사용합니다. 유효하지 않은 값이면 서버 요청 전에 page error fallback으로 보냅니다.
- 저장 수와 저장 여부는 읽기 API를 사용하며 컬렉션 저장 성공 후 기존 mutation에서 조회 캐시를 갱신합니다.
- 메뉴 `listImage`/`detailImage`, 리뷰 `reviewerProfileImage`는 READY `defaultSource.url`만 사용합니다. asset이 없을 때만 기존 URL을 사용하고 처리 중/실패 asset은 fallback 표시합니다.
- 서버에 last-order 필드가 없으므로 `lastOrderTime`은 optional이며 `closeTime`으로 생성하지 않습니다. 현재 UI는 이 필드를 소비하지 않습니다.
- 메뉴/리뷰 무한스크롤은 직접 `IntersectionObserver`를 page에 구현하지 않고, 공통 `useInfiniteScrollTrigger` 훅으로 sentinel ref와 intersect 상태를 받아 다음 페이지 요청을 트리거합니다.

## HASHI-284 메뉴 리디자인

- 메뉴 UI와 서버 원화 환산·환율 안내·대표 배지의 공통 계약은 [메뉴 상세 명세](../restaurantMenuDetail/RestaurantMenuDetailPage.spec.md#hashi-284-메뉴-리디자인)를 따른다. 기존 조회·권한·저장·예약·탭별 상태 계약은 유지한다.
- 메뉴·리뷰 목록의 최초 로딩은 스켈레톤으로 표시하고, 추가 조회 중에는 기존 목록을 유지한다.

## Verification

- [ ] `pnpm --filter @hashi/client lint`
- [ ] `pnpm --filter @hashi/client typecheck`
- [ ] `pnpm --filter @hashi/client build`
- [ ] `pnpm --filter @hashi/client test`
- [ ] `/restaurants/:restaurantId` 직접 접근 확인
- [ ] 탭 전환, 리뷰 더보기, 리뷰 이미지 뷰어, 안내 모달, fixed bottom bar 확인
- [ ] 사진 필터별 개수 및 필터와 무관한 상단 전체 개수 확인
- [ ] 사진 2열 원본 비율, 20장 추가 조회, 필터 변경 시 목록 및 스크롤 초기화 확인
- [ ] 사진 뷰어 선택 위치, 확대, 스와이프, 인디케이터 및 닫기 후 위치 복원 확인
- [ ] 사진 로딩, 빈 결과, 최초 및 추가 조회 재시도, 개별 이미지 실패 상태 확인
- [ ] 운영 빌드에는 목데이터와 가짜 사진 count가 연결되지 않는지 확인

## SEO 통합 (HASHI-152, 2026-12-01)

- 요약·매장 정보 성공 시 Restaurant metadata와 실제 로드된 첫 메뉴 범위를 등록한다. SEO만을 위해 메뉴·리뷰 탭을 선조회하지 않는다.
- 확인된 404만 NotFound를 등록하며 일시적 API 오류는 error boundary로 전달해 기존 정적 head를 유지한다.
- 가격 미제공 메뉴의 Offer와 존재하지 않는 평점/리뷰 수를 만들지 않는다. 현재 저장·사진·최근 식당·HDS 동작을 유지한다.

- SEO `aggregateRating`은 summary API rating/reviewCount만 사용한다. 리뷰 탭 대기·실패·별도 집계값으로 대체하지 않는다. 해당 상태별 JSON-LD 회귀 테스트를 유지한다.

## 리뷰 차단·신고

- HASHI-262·263에서 공통 리뷰 목록의 더보기 메뉴, 차단 확인 모달, 리뷰 신고 화면을 연결한다. 비회원이 액션을 선택하면 로그인 유도 바텀시트를 사용한다.
- 로그인 복귀 경로에 `reviewRestaurantId`를 포함한다. 로그인 후 해당 식당의 리뷰 탭을 다시 연다. 차단·신고 요청은 자동으로 전송하지 않는다.
- `GET /api/v1/restaurants/{restaurantId}/reviews`의 `mine`이면 더보기 메뉴를 숨기고, `reported`이면 신고 선택 시 토스트를 표시한다. 리뷰·사진 조회 캐시는 인증 세션별로 분리한다.
- `POST /api/v1/reviews/{reviewId}/author-blocks`가 성공하면 같은 식당의 모든 정렬 목록에서 `hiddenReviewIds`를 제거한다. 다른 식당의 리뷰와 사진 탭 캐시를 초기화해 다음 조회에서 서버의 양방향 차단 필터를 적용한다.
