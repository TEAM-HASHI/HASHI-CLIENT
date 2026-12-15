# Page Spec: `HomePage`

## HASHI-258 홈·로그인·404 리디자인

- 기준: Figma [홈](https://www.figma.com/design/UHaom01PvoRx2wRCYa1kS1/Hashi.kr?node-id=12105-52799), [로그인 안내](https://www.figma.com/design/UHaom01PvoRx2wRCYa1kS1/Hashi.kr?node-id=12793-66037). 404의 동작은 [NotFoundPage 명세](../notFound/NotFoundPage.spec.md)를 따른다.
- 기획 기준: HASHI-PLAN 원격 main `9d8d493`의 `HOME_MAIN`, `AUTH_LOGIN_REQUIRED`, `COMMON_NOT_FOUND`를 2026-12-02 확인했다. 아래 기존 승인 범위는 유지한다.
- 홈 헤더의 알림 진입점은 HASHI-266에서 `NotificationBellIcon`과 public `/notifications` 링크로 연결한다. 리디자인의 종 아이콘 위치와 44px 클릭 영역은 유지하며, 기존 준비 중 다이얼로그를 대체한다. HASHI-301에서 회원의 소식 미읽음 API를 연결해 빨간 점을 표시한다.
- 로그인 안내의 재생·모션 감소·실패 처리는 공용 [AuthGateBottomSheet 명세](../../features/auth/components/authGateBottomSheet/AuthGateBottomSheet.spec.md)를 따른다.
- 로그인 시트만의 배경 표시는 HDS BottomSheet의 선택적 `overlayClassName`으로 적용한다. 다른 바텀시트의 기본 표시와 동작은 유지한다.
- 로그인 여부에 따른 노출, 세션당 최초 안내, 바깥 영역·Escape 닫기, 카카오 로그인 시작과 목적지 전달, 홈의 기존 탐색·예약 진입은 유지한다. 신규 라우트·API는 추가하지 않는다.

## Purpose

- 사용자가 Hashi 서비스의 주요 기능과 추천 콘텐츠를 한눈에 확인하고 검색, 큐레이션, 예약, SNS 기반 맛집 콘텐츠, 하단 탭 화면으로 빠르게 이동할 수 있는 첫 진입 화면을 제공합니다.
- 현재 디자인 기준 구현 범위는 첨부 이미지의 홈 화면입니다.
- 새 공통 컴포넌트를 무리하게 만들지 않고, 현재 프로젝트에 이미 있는 HDS 컴포넌트와 아이콘을 우선 사용합니다.
- 메인 배너는 `GET /api/v1/magazines/banners` API와 `features/magazine`의 shared magazine banner query를 사용합니다.
- SNS 맛집 데이터는 `GET /api/v1/restaurants?type=sns-hot&size=5`로 조회합니다.

## Route

- path: `/`
- path constant:
  - `ROUTES.home`
- route owner:
  - `apps/client/src/app/router/routes.ts`
- layout:
  - `RootLayout`
  - `BottomNavigationLayout`
- access type:
  - public
- guard:
  - none
- lazy loading:
  - eager
  - 홈은 첫 진입 화면이므로 `lazyPages`에 넣지 않고 `routes.ts`에서 `HomePage`를 직접 import합니다.
- bottom navigation:
  - yes
  - 홈 페이지 내부에서 하단 네비게이션을 다시 만들지 않습니다.
  - `BottomNavigationLayout`이 `@hashi/hds-ui`의 `BottomNavigation`과 `@hashi/hds-icons`의 하단 탭 아이콘을 조립합니다.
- redirect:
  - unauthenticated: 없음
  - authenticated guest: 해당 없음
- auth status:
  - uses `useAuthStatus`: yes
  - 인증 세션 복원을 기다리며 페이지 전체를 차단하지 않고, 홈 콘텐츠 API와 병렬로 진행합니다.
  - 세션 복원 중에는 비로그인 상태를 확정하지 않고 `AuthGateBottomSheet`를 열거나 세션 노출 이력을 저장하지 않습니다.
  - 비로그인 사용자가 브라우저 세션에서 홈 페이지에 처음 진입하면 기존 `AuthGateBottomSheet`를 유지합니다.
  - 같은 브라우저 세션에서는 새로고침해도 로그인 유도 바텀시트를 반복 노출하지 않습니다.
  - 로그아웃 완료로 홈에 진입한 경우에는 첫 방문이어도 로그인 유도 바텀시트를 표시하지 않습니다.

## Location

- page path:
  - `apps/client/src/pages/home/HomePage.tsx`
- spec path:
  - `apps/client/src/pages/home/HomePage.spec.md`
- page-local components:
  - `apps/client/src/pages/home/components/HomeLogo.tsx`
  - `apps/client/src/pages/home/components/HomeSearchEntry.tsx`
  - `apps/client/src/pages/home/components/HomeCurationSection.tsx`
  - `apps/client/src/pages/home/components/HomeQuickMenuSection.tsx`
  - `apps/client/src/pages/home/components/AnywhereReservationCta.tsx`
  - `apps/client/src/pages/home/components/HotSnsRestaurantSection.tsx`
  - `apps/client/src/pages/home/components/QuickMenuItem.tsx`
- page-local hook:
  - `apps/client/src/pages/home/hooks/useHomePage.ts`
- page-local static content:
  - `apps/client/src/pages/home/constants/homeQuickLinks.ts`
- route registration:
  - `apps/client/src/app/router/path.ts`
  - `apps/client/src/app/router/routes.ts`
  - `apps/client/src/app/router/lazy.ts`는 변경하지 않습니다.

## Existing Asset Check

- 현재 저장소에는 `apps/client/src/shared/assets/logos/hashi-logo.svg` 브랜드 로고 asset이 있습니다.
- 현재 저장소에는 `HashiLogo` React 컴포넌트가 없습니다.
- 확인 범위:
  - `apps/client/src`
  - `packages`
  - `docs`
- 혼동하면 안 되는 기존 asset:
  - `packages/hds-icons/src/icons/HashiPickIcon.tsx`는 퀵 버튼용 하시 PICK 아이콘입니다.
  - `packages/hds-icons/src/rawIcons/hashi-pick.svg`도 브랜드 로고가 아닙니다.
  - `packages/hds-ui/src/components/carousel/assets/banner_magazine.png`는 Storybook용 carousel 예시 asset입니다.
  - `apps/client/src/shared/assets/images/empty.webp`, `not-found-redesign.svg`는 상태 화면 이미지입니다.

## Logo Asset Decision

- 결정:
  - 앱 UI에서 import해 사용하는 로고 asset은 `apps/client/src/shared/assets/logos/`에 둡니다.
- 위치:
  - `apps/client/src/shared/assets/logos/hashi-logo.svg`
- 사용 방식:
  - SVG를 React component로 새로 수동 변환하지 않고 Vite asset import로 사용합니다.

- HDS 승격 금지:
  - 브랜드 로고는 제품 브랜드 asset이므로 `packages/hds-icons`나 `packages/hds-ui`에 넣지 않습니다.
- 파일 기준:
  - 파일명은 kebab-case asset 관례로 `hashi-logo.svg`를 사용합니다.
  - SVG 내부 색상은 원본 asset 기준을 유지하고, 임의로 currentColor 아이콘처럼 만들지 않습니다.

## Requirements

- 홈 로고 오른쪽의 `@hashi/hds-icons`의 `BellIcon`/`NotificationBellIcon`를 public `ROUTES.notifications` 링크로 연결한다. [Figma 홈](https://www.figma.com/design/UHaom01PvoRx2wRCYa1kS1/Hashi.kr?node-id=12105-52799)의 `icon_bell` (`11320:170406`) 24 × 24px 형태를 React 아이콘 컴포넌트로 사용한다. 별도 SVG 이미지 파일은 추가하지 않는다. HASHI-301의 useNotificationUnreadQuery가 실제 회원 미읽음 여부로 빨간 점을 제어한다. 기존 로고/검색바 높이는 유지한다.

- [x] 상단 상태바 영역 아래에 Hashi 로고를 노출합니다.
- [x] 검색 진입 영역을 노출하고, 탭 또는 클릭 시 `ROUTES.search`로 이동합니다.
- [x] Hashi 로고와 검색 진입 영역, 검색바 아래 여백은 홈 본문 스크롤과 무관하게 상단에 고정합니다.
- [x] 앱에서 다른 화면을 열었다가 동일한 홈 이력으로 돌아오면 마지막 홈 스크롤 위치를 복원합니다.
- [x] 메인 배너 섹션 타이틀 `맛집 큐레이션을 둘러보세요!`를 노출합니다.
- [x] 메인 배너는 여러 장 carousel로 노출합니다.
- [x] 이미지형 HDS `Banner`와 Track 밖에 하나만 렌더링하는 `Carousel.Indicator`를 조합합니다. 스와이프 중에도 indicator는 배너 영역에 고정됩니다.
- [x] 메인 배너는 서버에서 받은 이미지와 매거진 ID를 사용해 해당 매거진 상세로 연결합니다.
- [x] 퀵 버튼 4개를 노출합니다.
  - 하시 PICK: `ROUTES.hashiPickRestaurants`
  - 인기 맛집: `ROUTES.popularRestaurants`
  - 매거진: `ROUTES.magazines`
  - 오늘의 식당: `ROUTES.todayRestaurant`
- [x] 어디든 예약 CTA를 노출하고, `예약하기` 버튼 클릭 시에만 `ROUTES.anywhereReservation`으로 이동합니다.
- [x] `SNS에서 핫한 일본 식당` 섹션을 노출합니다.
- [x] `SNS에서 핫한 일본 식당` 제목 줄 전체를 누르면 `ROUTES.hotSnsRestaurants`로 이동합니다.
- [x] SNS 기반 맛집 콘텐츠는 이미지, 식당명, 한 줄 요약을 리스트 형태로 보여주고, 항목 클릭 시 식당 상세 화면으로 이동합니다.
- [x] 하단 네비게이션은 홈, 저장, 지도, 내 예약, 마이 탭을 제공합니다.
- [x] 저장과 지도는 MVP 범위에서 준비중/임시 화면일 수 있으며, 홈 페이지 내부에서는 별도 구현하지 않습니다.
- [x] 이미지나 API 데이터가 아직 없을 때 최종 구현처럼 보이는 임시 체크보드 placeholder를 남기지 않습니다.

## Data Dependencies

### Query

- query:
  - 메인 배너 API는 `GET /api/v1/magazines/banners`를 사용하며, 매거진 리스트 페이지와 공유하므로 `features/magazine`의 magazine banner query를 사용합니다.
  - `useHomePage` 내부의 `homeBanners`는 shared magazine banner query로 조합합니다.
  - home hot SNS restaurants query
  - 퀵 링크는 page-local 정적 데이터로 유지합니다.
  - query/mutation 코드는 HDS나 아이콘 패키지에 넣지 않습니다.
- enabled condition:
  - 메인 배너 API: 홈 진입 즉시
  - hot SNS API: 홈 진입 즉시
- request params:
  - 메인 배너 API: `GET /api/v1/magazines/banners`, params 없음
  - `type`: `sns-hot`
  - `size`: `5`
- response shape:
  - `homeBanners` API response fields:
    - source: `MagazineBannerResponse`
    - `magazineId`
    - `title`
    - `bannerImageUrl`
  - `magazineId`와 `bannerImageUrl`이 있으면 홈 배너로 렌더링합니다.
  - `title`이 없으면 `맛집 큐레이션 배너`를 이미지 대체 텍스트 fallback으로 사용합니다.
  - source: `RestaurantListResponse.content`
  - `restaurantId` -> link id
  - `name` -> list title
  - `summary` fallback `genre` -> list summary
  - `thumbnailUrl` -> image
  - 상세 이동에 필요한 `restaurantId`가 없으면 잘못된 `/restaurants/:restaurantId` 경로를 만들지 않도록 해당 항목을 SNS 맛집 리스트에서 제외합니다.
- data owner:
  - `GET /api/v1/restaurants` endpoint는 `apps/client/src/features/restaurantList/api/getRestaurants.ts`의 공통 함수가 소유합니다.
  - 홈은 `apps/client/src/pages/home/api/getHotSnsRestaurants.ts`에서 `type=sns-hot`, `size=5` params를 전달하고, SNS 리스트 view model로 변환합니다.
- loading state:
  - 메인 배너 API: 배너 비율을 유지하는 `secondary-200` skeleton을 사용합니다.
  - SNS 맛집 API: 리스트 아이템 구조를 유지하는 `secondary-200` skeleton을 사용합니다.
- error state:
  - 전체 페이지 실패로 막지 않고 빈 SNS 리스트를 유지합니다.
  - route-level ErrorBoundary로 throw하지 않습니다.
  - 메인 배너 API: 전체 페이지 실패로 막지 않고 실패한 섹션만 재시도 UI를 제공합니다.
- empty state:
  - 배너 데이터가 없으면 메인 배너 영역을 숨깁니다.
  - SNS 리스트가 없으면 섹션을 숨기는 것을 우선합니다.
- refetch condition:
  - TanStack Query 기본 stale/refetch 정책을 따릅니다.
  - 메인 배너 API: 섹션 재시도 버튼 클릭 시 TanStack Query `refetch`를 호출합니다.

### Mutation

- mutation:
  - 없음
- request data:
  - 없음
- submit enabled condition:
  - 해당 없음
- success handling:
  - 해당 없음
- failure handling:
  - 해당 없음

## User Flow

1. 사용자가 `/`로 진입합니다.
2. 페이지가 인증 세션 복원과 병렬로 홈 콘텐츠를 구성합니다.
3. 세션 복원이 완료된 뒤 비로그인 상태이고 현재 브라우저 세션에서 아직 표시한 적이 없다면 기존 로그인 유도 바텀시트를 표시합니다.
4. 사용자가 검색 영역을 선택하면 홈에서 입력을 받지 않고 `/search`로 이동합니다.
5. 사용자가 메인 배너를 선택하면 해당 매거진 상세로 이동합니다.
6. 사용자가 퀵 버튼을 선택하면 연결된 앱 내부 화면으로 이동합니다.
7. 사용자가 어디든 예약 CTA의 `예약하기` 버튼을 선택하면 `/reservations/anywhere`로 이동합니다.
8. 사용자가 SNS 맛집 항목을 선택하면 해당 식당 상세로 이동합니다.
9. 사용자가 하단 네비게이션 탭을 선택하면 `BottomNavigationLayout`이 해당 route로 이동합니다.

## State

- local state:
  - `isAuthGateOpen`: 기존 로그인 유도 바텀시트 표시 여부
  - `sessionStorage['hashi:home-auth-gate-shown']`: 같은 브라우저 세션에서 로그인 유도 바텀시트 반복 노출 방지
- form state:
  - 없음
  - 홈 검색 영역은 입력 폼을 소유하지 않고 검색 페이지 진입점으로만 동작합니다.
- URL state:
  - 없음
- server state:
  - 메인 배너: `features/magazine`의 magazine banner query state
  - SNS 맛집 리스트: 홈 전용 query state
- derived state:
  - 로그인 상태와 세션 노출 여부를 반영한 `AuthGateBottomSheet` 표시 여부

## Validation

- field:
  - 없음
- submit enabled condition:
  - 해당 없음

## UI Structure

```text
HomePage
  HomeLogo
  HomeSearchEntry
  HomeCurationSection
    SectionHeading
    Carousel
  HomeQuickMenuSection
    QuickMenuItem x 4
  AnywhereReservationCta
  HotSnsRestaurantSection
    SectionHeading
    Restaurant link x N
  AuthGateBottomSheet

BottomNavigationLayout
  Outlet(HomePage)
  BottomNavigation
```

## Top-To-Bottom Component Mapping

### 0. Page shell and auth gate

- Reuse:
  - `BottomNavigationLayout`
  - `AuthGateBottomSheet`
  - `useAuthStatus`
- Do not create:
  - 홈 전용 하단 네비게이션
  - 홈 전용 로그인 유도 바텀시트
- Page-local:
  - `useHomePage`
  - 단순 content composition
- Notes:
  - `RootLayout`이 `main`과 `app-mobile-frame`을 제공하므로 홈 페이지 내부에서 다시 `main` 또는 `app-mobile-frame`을 만들지 않습니다.
  - 홈 본문은 `BottomNavigationLayout`의 하단 네비게이션 padding을 고려합니다.

### 1. Search entry

- Reuse:
  - `SearchBar` from `@hashi/hds-ui`
  - `SearchIcon` is already included in `SearchBar`
  - `ROUTES.search`
- Do not create:
  - 새 검색 input primitive
  - 새 검색 아이콘
- Page-local:
  - `HomeSearchEntry`
- Behavior:
  - 사용자가 홈에서 검색어를 입력하는 플로우가 아니라면 `SearchBar`를 실제 form input으로 운영하지 않습니다.
  - `SearchBar`를 `readOnly` 시각 요소로 렌더링하고, 실제 이동 컨트롤은 `ROUTES.search`로 이동하는 page-local `Link`가 담당합니다.
  - 아이콘/패딩을 포함한 검색 박스 전체가 클릭 진입점이 되도록 `HomeSearchEntry`에서 링크 클릭 영역을 제공합니다.
  - 접근 가능한 컨트롤 이름은 `식당 또는 메뉴 검색하기`로 제공합니다.
- Risk:
  - `SearchBar` 내부는 `input type="search"`입니다. `div onClick` navigation만 붙이면 의미상 클릭 가능한 컨트롤이 불명확합니다.
  - 이 충돌을 줄이기 위해 홈에서는 `SearchBar`를 `readOnly`와 `tabIndex={-1}`로 렌더링하고, 실제 검색어 입력은 검색 페이지가 소유합니다.

### 2. Main banner

- Reuse:
  - `Carousel` from `@hashi/hds-ui`
- Do not create:
  - 새 HDS banner/carousel component
  - `packages/hds-ui`에 Hashi 큐레이션 copy가 박힌 banner component
- Page-local:
  - `HomeCurationSection`
- Assets:
  - 최종 배너 이미지는 서버 응답의 `bannerImageUrl`을 사용합니다.
  - 임시 체크보드 placeholder를 최종 구현처럼 남기지 않습니다.
- Data:
  - 최종 서버 응답은 `GET /api/v1/magazines/banners`의 `MagazineBannerResponse`를 사용합니다.
  - 문구는 이미지에 포함되어 있으므로 홈 UI가 별도 제목/설명 copy를 배너 위에 덧씌우지 않습니다.
- Behavior:
  - 배너 전체가 `magazineId`에 해당하는 매거진 상세로 이동하는 내부 링크로 동작합니다. 인스타그램 URL이 없어도 동일하게 이동합니다.
  - carousel은 여러 장을 지원하고, 단일 배너 데이터만 있을 때도 구조는 `Carousel` 기반으로 유지합니다.

### 3. Quick buttons

- Reuse icons:
  - `HashiPickIcon`
  - `PopularIcon`
  - `MagazineIcon`
  - `TodayRestaurantIcon`
- Reuse route constants:
  - `ROUTES.hashiPickRestaurants`
  - `ROUTES.popularRestaurants`
  - `ROUTES.magazines`
  - `ROUTES.todayRestaurant`
- Do not create:
  - 새 HDS quick-button component
  - 새 아이콘
- Page-local:
  - `HomeQuickMenuSection`
  - `QuickMenuItem`
- Behavior:
  - 각 버튼은 `button`보다 `Link`를 우선합니다.
  - 아이콘은 장식으로 처리하고 텍스트 label이 접근 가능한 이름이 되게 합니다.
- Layout:
  - 좁은 모바일 화면에서도 퀵 메뉴가 부모 영역을 넘지 않도록 합니다.

### 4. Anywhere reservation CTA

- Reuse:
  - `Button` from `@hashi/hds-ui` for `예약하기`
  - `CheckIcon` from `@hashi/hds-icons` for 검은 원 안 체크 아이콘
  - `ROUTES.anywhereReservation`
- Do not create:
  - 예약 CTA를 HDS 컴포넌트로 승격
  - 예약 route 또는 auth flow를 CTA 내부에 숨기는 shared component
- Page-local:
  - `AnywhereReservationCta`
- Behavior:
  - `예약하기` 버튼 클릭 시에만 어디든 예약 화면으로 이동합니다.
  - CTA container 전체를 링크나 버튼으로 만들지 않습니다.
  - 어디든 예약 페이지는 `authOnly`이므로 비로그인 사용자는 기존 route guard 정책에 따라 `/login-required`로 이동합니다.

### 5. SNS hot restaurants section

- Reuse:
  - 현재 재사용 가능한 식당 리스트/카드 컴포넌트는 확인되지 않았습니다.
  - 이미지 렌더링은 HDS `Thumbnail`을 사용해 URL 누락과 이미지 로드 실패를 내부 fallback으로 처리합니다.
- Do not create:
  - 초기부터 `shared/components/RestaurantCard`
  - HDS 식당 카드
  - SNS 데이터 shape에 묶인 HDS component
- Page-local:
  - `HotSnsRestaurantSection`
- Data:
  - 최소 필드:
    - `restaurantId`
    - `name`
    - `summary`
    - `imageUrl`
    - `imageAlt`
  - 이동 대상은 식당 상세로 통일합니다.
  - 공통 `getRestaurantDetailPath(restaurantId)` helper로 `ROUTES.restaurantDetail`의 동적 URL을 생성합니다.
  - `restaurantId`는 사전 인코딩하지 않은 원본 값을 전달하고, helper 내부의 `generatePath`가 URL path segment를 인코딩합니다.
- Behavior:
  - 항목 전체를 링크로 만들고, 제목과 요약은 1줄 말줄임으로 처리합니다.
  - 이미지 alt는 식당명만 반복하지 말고 이미지 의미가 있으면 `돈카츠 후쿠마루 도쿄역 야에스점 대표 메뉴`처럼 작성합니다.

### 6. Bottom navigation

- Reuse:
  - `BottomNavigationLayout`
  - `BottomNavigation`
  - `HomeIcon`, `SaveIcon`, `MapIcon`, `MyReservationIcon`, `MyIcon`
- Do not create:
  - 홈 페이지 내부 하단 네비게이션
  - 홈 전용 bottom tab data
- Notes:
  - 이미 `BottomNavigationLayout`에서 route별 active value와 navigation을 담당합니다.
  - 홈 구현은 bottom fixed 영역과 겹치지 않도록 본문 spacing만 확인합니다.

## Component Boundary Decisions

- HDS 사용:
  - `SearchBar`
  - `Button`
  - `Carousel`
  - `BottomNavigation` through `BottomNavigationLayout`
- HDS icons 사용:
  - `HashiPickIcon`
  - `PopularIcon`
  - `MagazineIcon`
  - `TodayRestaurantIcon`
  - `CheckIcon`
  - `HomeIcon`
  - `SaveIcon`
  - `MapIcon`
  - `MyReservationIcon`
  - `MyIcon`
- App shared 사용:
  - `AuthGateBottomSheet`
  - `useAuthStatus`
- Page-local로 구현:
  - `HomeLogo`
  - `HomeSearchEntry`
  - `HomeCurationSection`
  - `HomeQuickMenuSection`
  - `QuickMenuItem`
  - `AnywhereReservationCta`
  - `HotSnsRestaurantSection`
  - `useHomePage`
  - `constants/homeQuickLinks.ts`의 퀵 링크 정적 데이터
- 새로 만들지 않을 것:
  - HDS `HomeBanner`
  - HDS `RestaurantCard`
  - HDS `QuickButton`
  - App shared `RestaurantCard`
  - App shared `BottomNavigation`

## Navigation

- entry:
  - `/`
- links:
  - Search entry: `ROUTES.search`
  - Main banner: `ROUTES.magazineDetail`
  - 하시 PICK: `ROUTES.hashiPickRestaurants`
  - 인기 맛집: `ROUTES.popularRestaurants`
  - 매거진: `ROUTES.magazines`
  - 오늘의 식당: `ROUTES.todayRestaurant`
  - 어디든 예약: `ROUTES.anywhereReservation`
  - SNS 리스트 항목: `ROUTES.restaurantDetail`
- route params:
  - SNS 리스트 식당 상세 이동: `restaurantId`
  - 메인 배너의 매거진 상세 이동: `magazineId`
- search params:
  - 없음
- success redirect:
  - 없음
- failure redirect:
  - 없음
- back behavior:
  - browser default
- auth redirect:
  - 홈은 public입니다.
  - 어디든 예약, 저장, 내 예약, 마이 등 authOnly route 진입 시 라우터 guard 정책을 따릅니다.

## 스크롤

- 공통 `RootLayout`의 모바일 레이아웃을 사용합니다.
- responsive:
  - 좁은 모바일 화면에서도 검색 placeholder, CTA 문구, 버튼 텍스트가 겹치지 않아야 합니다.
  - 공통 앱 레이아웃의 모바일 너비 정책을 따릅니다.
- fixed area:
  - Hashi 로고와 검색 진입 영역은 상단 고정 영역에서 표시합니다.
  - 스크롤 콘텐츠가 상단 고정 영역 아래로 겹치지 않도록 합니다.
  - 고정 상단 영역이 본문을 덮지 않도록 본문은 상단 영역 높이만큼 padding을 확보합니다.
  - 하단 네비게이션은 `BottomNavigationLayout`의 `app-mobile-fixed-bottom`이 담당합니다.
- scroll area:
  - 홈 본문만 세로 스크롤됩니다.
  - fixed bottom navigation과 마지막 리스트 항목이 겹치지 않아야 합니다.
- empty/loading/error layout:
  - 메인 배너 API loading/error/empty는 `HomeCurationSection`에서 섹션 단위로 처리합니다.
  - SNS 맛집 API loading은 `HotSnsRestaurantSection`에서 섹션 단위 skeleton으로 처리합니다.
  - SNS 맛집 API 응답이 비어 있거나 사용할 수 있는 항목이 없으면 `HotSnsRestaurantSection`을 렌더링하지 않습니다.

## 디자인 기준

- 브랜드 로고는 73×23px이며, 검색바 아래 20px 여백까지 고정 상단 영역에 포함한다.
- 메인 배너는 353:160 비율, 모서리 5px을 적용한다. 인디케이터는 오른쪽 20px, 아래 23px에 둔다.

## Accessibility

- 홈 본문은 `RootLayout`의 `main` 안에서 렌더링합니다.
- 검색 진입점은 클릭 가능한 컨트롤 하나로 만들고 명확한 accessible name을 제공합니다.
- 퀵 버튼과 SNS 리스트 항목은 링크로 구현합니다.
- 어디든 예약 CTA는 `예약하기` 버튼만 interactive element로 구현합니다.
- 장식 아이콘은 `aria-hidden="true"`로 처리합니다.
- 이미지에는 의미 있는 `alt`를 제공합니다.
- 배너 carousel을 사용할 경우 `Carousel.Root`에 `aria-label`을 제공합니다.
- 텍스트 말줄임은 시각 표현에만 사용하고, 링크 이름이 과도하게 잘리지 않도록 제목 텍스트는 DOM에 유지합니다.

## Error Handling

- API error:
  - 메인 배너 API는 섹션 단위 loading/error/retry UI를 사용합니다.
  - SNS 맛집 API는 전체 페이지를 막지 않고 빈 섹션 fallback으로 처리합니다.
- validation error:
  - 없음
- exceptional case:
  - 이미지 로드 실패 시 레이아웃이 깨지지 않도록 고정 크기/비율과 배경색을 유지합니다.
  - SNS 맛집 이미지는 URL이 없거나 이미지 요청이 403/404/CORS 등으로 실패하면 HDS `Thumbnail`의 내부 fallback을 렌더링합니다.
  - route target이 확정되지 않은 콘텐츠는 클릭 가능한 UI로 노출하지 않습니다.
- user-facing message:
  - 홈 전체 error message는 만들지 않습니다.
  - 특정 섹션 실패가 사용자에게 의미 있을 때만 짧은 안내를 노출합니다.
- retry or fallback:
  - 메인 배너 API 실패 시 섹션 단위 재시도 버튼을 제공합니다.

## Implementation Notes

- `HomePage.tsx`는 page-local section 컴포넌트 조합과 auth gate 렌더링에 집중합니다.
- 퀵 링크 정적 데이터는 `apps/client/src/pages/home/constants/homeQuickLinks.ts`에 둡니다.
- 홈 데이터 반환, 검색 path, 어디든 예약 이동, 식당 상세 path 생성, 로그인 유도 바텀시트 상태는 `apps/client/src/pages/home/hooks/useHomePage.ts`가 담당합니다.
- 메인 배너 query는 `features/magazine`의 shared magazine banner query를 사용하고, `useHomePage`는 홈 화면에 필요한 view model로 조합합니다.
- SNS 맛집 query는 `useHomePage` 내부에서 `useHotSnsRestaurantsQuery`로 조회합니다.
- `GET /api/v1/restaurants` endpoint 자체는 `features/restaurantList`의 공통 API 함수를 재사용합니다.
- 여러 페이지에서 같은 홈 콘텐츠 API를 재사용하게 될 때만 feature/shared 승격을 검토합니다.
- route path 조합이 필요하면 문자열 직접 조합을 흩뿌리지 말고 page-local helper를 둡니다.
- 로고는 새 SVG asset으로 추가하고 Vite asset import로 사용합니다.

## Verification

- [x] `corepack pnpm --filter @hashi/client lint`
- [x] `corepack pnpm --filter @hashi/client typecheck`
- [x] `corepack pnpm --filter @hashi/client build`
- [x] `corepack pnpm --filter @hashi/client test`
- [x] `corepack pnpm format:check`
- [x] `git diff --check`
- [ ] `/` 직접 진입 확인
- [ ] 비로그인 상태에서 브라우저 세션 첫 홈 진입 시 `AuthGateBottomSheet` 표시 확인
- [ ] 같은 브라우저 세션에서 새로고침 또는 재진입 시 `AuthGateBottomSheet` 반복 미표시 확인
- [ ] 검색 영역 선택 시 `/search` 이동 확인
- [ ] 퀵 버튼 4개 route 이동 확인
- [ ] 어디든 예약 CTA 선택 시 `/reservations/anywhere` 또는 auth redirect 정책 확인
- [ ] SNS 리스트 항목 route 이동 확인
- [ ] 메인 배너 carousel swipe/scroll 동작 확인
- [ ] 하단 네비게이션 active 상태와 탭 이동 확인
- [ ] 320px, 393px, 430px 폭에서 텍스트 겹침과 하단 네비게이션 겹침 확인

## SEO

- 색인 정책: `index, follow`
- canonical: `https://www.hashi.kr/`
- 문서 제목과 설명은 HASHI 홈의 서비스 가치와 노출 중인 맛집 콘텐츠를 요약합니다.
- 정적 HTML에 `Organization`, `WebSite` 구조화 데이터를 제공합니다.
- semantic snapshot에는 유효한 Instagram URL이 있는 현재 매거진 배너와 SNS 인기 맛집 링크를 함께 제공합니다.
- browser runtime은 배너와 SNS 맛집 첫 조회가 모두 성공한 뒤 같은 SEO model을 등록합니다. loading 또는 API error 중에는 빌드에서 검증한 정적 head를 빈 model로 덮어쓰지 않습니다.
- 프리렌더 snapshot은 빈 React root와 겹쳐진 전환 shell에 있다가 홈 SPA의 첫 commit 직후 제거됩니다. 인증 복원 동안 홈이 `null`을 렌더하지 않아 중간 빈 화면과 그에 따른 CLS를 만들지 않습니다.
- 상세 설계는 `docs/architecture/seo.md`를 따릅니다.

- 2026-12-01 HASHI-152: 최신 develop의 내부 매거진 상세 이동과 화면 상태를 유지하고, 필수 데이터 성공 후 최초 조회 범위의 PageSeo를 등록합니다. 로딩·일시 오류에서 기존 정적 head를 빈 데이터로 덮지 않습니다.

## HASHI-279 알림 동의 UI 검수

개발 환경의 `?previewNotificationConsent=granted|denied|dismissed`에서 최초 동의 모달·결과 안내를 확인한다. HASHI-305부터 지원 앱의 일반 홈과 production에는 RN의 설치별 완료 이력에 따라 표시하며, 일반 브라우저·구버전 앱에는 자동 표시하지 않는다. UI 검수 어댑터는 실제 기기 권한 요청이나 광고성 수신 동의를 저장하지 않으며 기존 홈 API 흐름을 변경하지 않는다. 컴포넌트 계약은 notificationSettings/NotificationSettingsPage.spec.md를 따른다.

동의 모달 검수 URL에서는 기존 자동 로그인 안내를 표시하거나 표시 이력을 저장하지 않는다. 검수 후 일반 홈에 진입하면 기존 세션 최초 노출 조건을 유지한다.

검수 시나리오는 `HomePage`에서 한 번만 읽고 검증한다. 같은 값으로 로그인 안내 억제와 검수 컴포넌트 표시를 결정하고, 검수 컴포넌트에는 `permissionResult`로 전달한다. 시나리오가 바뀌면 모달 상태를 초기화한다. 검수 컴포넌트는 URL을 다시 해석하지 않는다.

최초 동의 API·이력·권한 결과·실패 재시도는 features/notificationPreferences/NotificationPreferences.spec.md를 따른다. 기기 조회 또는 최초 모달 처리 중에는 기존 로그인 안내를 잠시 숨겨 중첩을 막는다.

## HASHI-301 홈 소식 미읽음

features/notification의 useNotificationUnreadQuery와 notificationQueryKeys.unread(sessionVersion)를 사용한다. 회원에서만 GET /api/v1/notifications/unread를 실행하며 서버 hasUnread가 true일 때 종 아이콘에 빨간 점을 표시한다. 비회원/온보딩 사용자는 조회하지 않는다. 새 페이지 진입·창 복귀 시 갱신하고 실패로 홈 콘텐츠를 중단하지 않는다. 목록 조회만으로 점을 지우지 않으며 서비스 공지·기기 알림 권한·수신 설정과 연동하지 않는다. 개별 소식 읽음 성공 후 서버 미읽음을 재조회하고, 일부 페이지만 보고 전체 읽음으로 추정하지 않는다. 로그아웃·계정 전환은 세션별 query key로 이전 값을 분리한다.

검증: 회원/비회원, 홈 재진입, 읽음 후 서버 재조회, 부분 목록에 없는 미읽음 유지 및 기존 홈 헤더/네이티브 대체 회귀. 실제 회원 OAuth/RN은 별도 통합 검수다.

빨간 점은 별도 overlay를 겹치지 않고 기존 HDS 일반 BellIcon과 점이 포함된 NotificationBellIcon을 서버 상태에 따라 전환한다. 링크의 접근 가능한 이름에도 미읽음 여부를 포함한다.
