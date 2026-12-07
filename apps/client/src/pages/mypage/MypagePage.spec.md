# Page Spec: `MypagePage`

Jira: HASHI-106

리디자인: HASHI-200

## 현재 브랜치 범위와 후속 작업

- 이 브랜치는 마이페이지의 프로필, 주요 메뉴 버튼, 서비스 이용 및 계정 메뉴의 리디자인을 반영합니다.
- 아래 MVP 제외 항목은 현재 구현 상태를 설명하며, 최신 기획에서 기능을 제외한다는 의미는 아닙니다.
- 프로필 수정과 회원탈퇴 API는 각 전용 페이지에서 연동되어 있으며, 마이페이지는 해당 페이지로 이동합니다. 내부 공지사항 화면 연결도 유지합니다.
- 저장 식당 수는 `GET /api/v1/users/me/saved-restaurants/count`로 조회합니다. 저장 식당 버튼은 `/saved` 컬렉션 목록으로 이동하며, 포인트 화면 이동은 후속 기능 작업으로 남아 있습니다.
- 저장 식당 수는 진입할 때마다 재조회하며 HTTP 캐시를 사용하지 않습니다. 다른 조회의 공통 캐시 정책은 유지합니다.
- 저장 식당 수 캐시는 인증 세션별로 분리하며, 계정 변경 전의 늦은 응답이 새 세션의 숫자를 덮어쓰지 않습니다.
- 조회 캐시는 공통 30초 정책을 유지하며, 리뷰 작성 및 예약 생성·취소 성공 시 포인트 잔액을 무효화합니다. 리뷰 작성·삭제 성공 시 작성한 리뷰 수를 무효화합니다.
- 프로필 수정에서 서버에 변경사항이 저장되면 `MY_INFO_QUERY_KEY`와 `MY_PROFILE_SUMMARY_QUERY_KEY`를 무효화합니다. 다른 기기나 서버에서 변경된 정보를 진입 즉시 반영할지는 별도의 최신 조회 정책으로 확정해야 합니다.

## Purpose

- 로그인한 사용자가 마이 페이지에서 본인의 프로필, 사용 가능 포인트, 마이 리뷰 개수, 고객지원 메뉴를 확인할 수 있게 합니다.
- 마이 페이지는 하단 네비게이션의 `마이` 탭 진입 화면입니다.
- 내가 찜한 식당 버튼은 `/saved` 컬렉션 목록으로 이동합니다.
- 프로필 수정 버튼은 `/profile/edit`로 이동하며, 조회·저장·사진 변경 및 삭제는 프로필 수정 페이지가 담당합니다.
- 미연동 기능은 UI를 노출하고, 각 기능의 준비 상태에 따라 안내 모달 또는 별도 페이지로 연결합니다.

## Route

- path: `/mypage`
- path constant:
  - `ROUTES.mypage`
- route owner:
  - `apps/client/src/app/router/routes.ts`
- layout:
  - `RootLayout`
  - `BottomNavigationLayout`
- access type:
  - `authOnly`
- guard:
  - `AuthOnlyRoute`
- lazy loading:
  - `lazyPages.mypage`
- bottom navigation:
  - yes
  - 하단 네비게이션은 페이지 내부에서 직접 구현하지 않고 `BottomNavigationLayout`에서 제공합니다.
- redirect:
  - unauthenticated: `ROUTES.loginRequired`

## Location

```txt
apps/client/src/pages/mypage/
├── MypagePage.tsx
├── MypagePage.test.tsx
├── MypagePage.spec.md
├── api/
│   └── getMySavedRestaurantCount.ts
├── components/
│   ├── MypageProfile.tsx
│   ├── MypagePointSummary.tsx
│   ├── MenuButton.tsx
│   ├── MypageMenuSection.tsx
│   └── MenuItem.tsx
├── constants/
│   └── mypageMenu.ts
├── hooks/
│   └── useMypagePage.ts
├── types.ts
└── index.ts

apps/client/src/shared/components/comingSoonDialog/
├── ComingSoonDialog.tsx
└── index.ts

apps/client/src/features/point/
├── api/
│   └── getMyPointBalance.ts
├── hooks/
│   └── useMyPointBalanceQuery.ts
├── queries/
│   └── pointQueryOptions.ts
└── index.ts

apps/client/src/features/review/
├── api/
│   └── getMyReviewCount.ts
└── queries/
    └── useMyReviewCountQuery.ts

apps/client/src/features/user/
├── api/
│   └── getMyProfileSummary.ts
├── hooks/
│   └── useMyProfileSummaryQuery.ts
└── index.ts
```

설계 기준:

- `request`와 공통 response 처리는 `shared/api`를 사용합니다.
- API 응답 타입은 `shared/api/generated/openapi.ts`의 `components['schemas']` 타입을 참조합니다.
- `request<T>()`는 성공 응답의 `data`가 비어 있을 수 있으므로 endpoint 함수에서 UI view type으로 정규화합니다.
- 다른 페이지에서도 재사용되는 포인트 잔액 조회는 `features/point`에서 관리합니다.
- 리뷰 개수 조회는 `features/review`, 사용자 프로필 요약 조회는 `features/user`에서 관리합니다.
- API 연동 전후 테스트 fixture가 필요하면 해당 테스트 파일 안에서 endpoint별 mock으로 둡니다.

## Requirements

- [x] 사용자 프로필 영역을 보여줍니다.
  - 프로필 이미지
  - 닉네임
  - 수정 버튼
- [x] 프로필 정보는 `GET /api/v1/users/me/profile-summary`로 조회합니다.
- [x] 프로필 수정 버튼은 `/profile/edit`로 이동합니다.
- [x] 사용 가능 포인트를 보여줍니다.
- [x] 포인트는 `GET /api/v1/points/me`로 조회합니다.
- [x] 예약/리뷰 관련 주요 메뉴를 보여줍니다.
  - 내가 찜한 식당
  - 마이 리뷰
- [x] 내가 찜한 식당 버튼은 `/saved` 컬렉션 목록으로 연결합니다.
- [x] 내가 찜한 식당 count는 서버의 `savedRestaurantCount`로 표시합니다.
- [x] 내가 찜한 식당 메뉴 클릭 시 `/saved`로 이동합니다.
- [x] 마이 리뷰 count는 `GET /api/v1/reviews/me/count`로 조회합니다.
- [x] 마이 리뷰 메뉴는 사용자가 작성한 리뷰 또는 작성 가능한 리뷰를 확인하는 페이지로 이동합니다.
- [x] 고객지원 메뉴를 보여줍니다.
  - 공지사항
  - 문의하기
  - 개선 제안
  - 이용약관
- [x] 공지사항은 앱 내 `/notices`, 이용약관은 앱 내 `/terms` 페이지로 이동합니다.
- [x] 문의하기와 개선 제안은 Hashi 공식 카카오톡 채널로 이동합니다.
- [x] 계정 섹션에 로그아웃과 회원탈퇴 메뉴를 보여줍니다.
- [x] 로그아웃 클릭 시 `POST /api/v1/auth/logout`을 refresh 쿠키와 함께 호출합니다.
- [x] 회원탈퇴 클릭 시 `ROUTES.withdrawal`로 이동합니다.
- [x] 하단 네비게이션은 고정으로 유지됩니다.

## MVP Scope

### Included

- 프로필 정보 API 연동 및 표시
- 사용 가능 포인트 API 연동 및 표시
- 내가 찜한 식당 메뉴 UI 표시
- 내가 찜한 식당 count API 연동 및 표시
- 내가 찜한 식당 클릭 시 컬렉션 목록으로 이동
- 마이 리뷰 count API 연동 및 표시
- 마이 리뷰 페이지 이동
- 공지사항 페이지(`/notices`) 이동
- 문의하기 외부 링크 이동
- 개선 제안 외부 링크 이동
- 이용약관 페이지(`/terms`) 이동
- 계정 섹션 UI 표시
- 로그아웃 성공 시 인증 정보와 캐시 정리 후 로그인 화면 이동
- 회원탈퇴 페이지 이동
- 프로필 수정 페이지의 API 연동 및 저장 후 프로필 요약 갱신
- 회원탈퇴 페이지의 API 연동 및 탈퇴 완료 후 세션·캐시 정리

### Excluded

- 포인트 화면 이동
- 로그아웃 API 운영 배포 후 운영 환경 동작 확인

MVP 제외 항목은 디자인에 노출되는 범위와 노출되지 않는 범위를 구분합니다.

- 노출 유지: 프로필 수정 버튼, 내가 찜한 식당, 계정 섹션, 로그아웃, 회원탈퇴

## Shared Component: `ComingSoonDialog`

MVP 제외 기능은 여러 페이지에서 반복될 수 있으므로 page-local이 아니라 `apps/client/src/shared/components/comingSoonDialog`에 둡니다.

역할:

- 준비중 기능임을 안내합니다.
- 확인 버튼으로 닫을 수 있습니다.
- 실제 route 이동이나 API 호출은 하지 않습니다.

디자인 문구:

- title: `서비스를 준비하고 있어요.`
- description:
  - `더 편한 Hashi 이용을 위해`
  - `현재 기능을 준비하고 있어요.`
- action label: `확인`

예상 API:

```tsx
type ComingSoonDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
}
```

구현 기준:

- HDS `Dialog`를 조합합니다.
- icon은 HDS icon의 `SmileIcon`을 사용합니다.
- 확인 버튼은 닫힘만 담당합니다.
- 도메인 문구가 아닌 공통 준비중 안내이므로 shared component로 둡니다.

## UI Sections

### 1. Profile Section

사용자의 기본 프로필 정보를 표시합니다.

노출 정보:

- 프로필 이미지
- 닉네임
- 수정 버튼

데이터:

- `nickname`: `GET /api/v1/users/me/profile-summary`
- `profileImageUrl`: `GET /api/v1/users/me/profile-summary`

동작:

- 수정 버튼을 누르면 `ROUTES.profileEdit`로 이동합니다.
- 프로필 이미지가 없으면 HDS `Avatar`의 guest fallback을 사용합니다.

### 2. Point Section

사용자의 사용 가능 포인트를 표시합니다.

노출 정보:

- label: `사용 가능 포인트`
- value: 예: `7,000 P`

데이터:

- `balance`: `GET /api/v1/points/me`

포인트 값은 서버에서 내려주는 숫자를 화면 표시용 문자열로 포맷합니다.
`{ balance: 0 }`은 `0 P`로 표시하고, 응답 data가 `null`이거나 `balance`가 숫자가 아니면 `AsyncBoundary`로 오류를 전파합니다.

### 3. Primary Menu Buttons

예약/리뷰 관련 주요 메뉴를 카드 형태로 보여줍니다.

#### 내가 찜한 식당

- count는 `GET /api/v1/users/me/saved-restaurants/count`의 `savedRestaurantCount`로 표시합니다.
- 여러 컬렉션에 저장한 동일 식당은 한 번만 세며 삭제된 식당은 제외합니다. 집계는 서버가 담당합니다.
- 사용자가 클릭하면 `/saved` 컬렉션 목록으로 이동합니다.
- 강조 카드 배경은 `bg-cool-gray-800` 토큰을 사용합니다.

#### 마이 리뷰

- 사용자가 작성한 리뷰 또는 작성 가능한 리뷰를 확인하는 마이 리뷰 페이지로 이동합니다.
- 우측에 마이 리뷰 개수를 표시합니다.
- count 데이터는 `GET /api/v1/reviews/me/count`의 `reviewCount`를 사용합니다.
- route: `ROUTES.myReviews`

### 3-1. Event Banner

주요 메뉴 카드 아래에 이벤트 배너를 보여줍니다.

- 디자인: Figma `Hashi.kr` > 2️⃣ 서비스 전체 화면 [2차 스프린트] > 마이 페이지 > `마이` (node-id 11609-238977), 배너 `indicator_pagination` (11609-239031)
- 문구: `[EVENT]` / `친구 초대하고` + `400 포인트 받기`(primary-400). 금액은 Figma 그대로이며 친구 초대 페이지(`4,000P`)와 다르므로 디자인 확인이 필요합니다.
- 누르면 `ROUTES.friendInvite`로 이동합니다.
- HDS `Carousel`로 감쌉니다. Figma는 3장(두 번째: `Hashi Pick 예약시 2000 포인트 지급`, 세 번째: 미정)이지만, 확정된 친구 초대 배너 한 장만 노출합니다. 배너는 `MypageEventBanner`의 목록에 추가합니다.
- 인디케이터는 배너 아래 10px, 6px 점·4px 간격, 현재 `warm-gray-300`·나머지 `warm-gray-100`입니다. 한 장이면 HDS가 점을 숨기지만 자리는 유지해, 서비스 이용 섹션까지 간격(배너 아래 56px)이 장수와 관계없이 같습니다.

### 4. Service Menu Section

서비스 이용 관련 메뉴를 보여줍니다.

#### 공지사항

- 앱 내 공지사항 페이지(`ROUTES.notices`)로 이동합니다.

#### 문의하기

- Hashi 공식 카카오톡 채널로 이동합니다.
- 외부 URL은 `HASHI_KAKAO_CHANNEL_URL` 상수로 관리합니다.

#### 개선 제안

- Hashi 공식 카카오톡 채널로 이동합니다.
- 외부 URL은 `HASHI_KAKAO_CHANNEL_URL` 상수로 관리합니다.

#### 이용약관

- 앱 내 이용약관 페이지(`ROUTES.terms`)로 이동합니다.

### 5. Account Menu Section

- 로그아웃과 회원탈퇴 메뉴를 표시합니다.
- 로그아웃 성공 시 인증 정보와 전체 Query 캐시를 정리하고 로그인 화면으로 이동합니다. 공개 조회에도 사용자별 찜 상태 등이 포함될 수 있으므로 캐시를 함께 비웁니다. 실패 시 세션을 유지하고 공통 오류 토스트를 표시하며, 요청 중에는 로그아웃 버튼을 비활성화합니다.
- 요청 시작 이후 다른 인증 세션으로 변경되면 이전 로그아웃의 성공 응답을 무시합니다. 인증 만료로 이미 비로그인이 된 경우에는 캐시 정리와 로그인 화면 이동을 마무리합니다.
- 회원탈퇴는 `ROUTES.withdrawal`로 이동합니다. 탈퇴 요청과 예외 처리는 해당 페이지가 담당하며, 완료 시 세션과 캐시를 정리하고 로그인 화면으로 이동합니다.
- 서비스 이용 영역과 같은 `MypageMenuSection` 레이아웃을 재사용합니다.

## Data Dependencies

### Query: Profile Summary

마이 페이지 진입 시 사용자 프로필 요약 정보를 조회합니다.

```txt
GET /api/v1/users/me/profile-summary
```

Generated OpenAPI type:

```ts
type ProfileSummaryResponse = components['schemas']['ProfileSummaryResponse']
```

page-local normalized type:

```ts
type MypageProfileSummary = {
  nickname: string
  profileImageUrl?: string | null
}
```

normalization:

- `nickname`: 성공 응답에서 비어 있으면 에러로 처리합니다.
- `profileImageUrl`: `null`

notes:

- generated 타입은 `profileImageUrl?: string`이지만, Swagger description은 프로필 사진 미등록 시 `null`을 내려준다고 명시합니다.
- page-local 타입은 실제 응답과 이미지 fallback 처리를 위해 `string | null | undefined`를 허용합니다.
- `request<ProfileSummaryResponse>()` 결과가 `null`이거나 `nickname`이 비어 있으면 정상 프로필 데이터가 아니므로 ErrorBoundary로 전파합니다.

### Query: Point Balance

마이 페이지 진입 시 사용 가능 포인트를 조회합니다.

```txt
GET /api/v1/points/me
```

Generated OpenAPI type:

```ts
type PointBalanceResponse = components['schemas']['PointBalanceResponse']
```

feature normalized type:

```ts
type MyPointBalance = {
  availablePoint: number
}
```

validation:

- 숫자인 `balance`를 `availablePoint`로 매핑합니다.
- `{ balance: 0 }`은 유효한 0포인트 응답으로 처리합니다.

notes:

- Swagger description은 포인트 이력이 없는 사용자의 `balance`를 `0`으로 내려준다고 명시합니다.
- `request<PointBalanceResponse>()` 결과가 `null`이거나 `balance`가 숫자가 아니면 계약 위반 오류를 ErrorBoundary로 전파합니다.

### Query: My Review Count

마이 페이지 진입 시 마이 리뷰 개수를 조회합니다.

```txt
GET /api/v1/reviews/me/count
```

Generated OpenAPI type:

```ts
type MyReviewCountResponse = components['schemas']['MyReviewCountResponse']
```

feature normalized type:

```ts
type MyReviewCountData = {
  myReviewCount: number
}
```

validation:

- `reviewCount`가 숫자로 제공되면 `myReviewCount`로 매핑합니다.
- API data가 `null`이거나 `reviewCount`가 없으면 계약 위반 오류를 발생시킵니다.

notes:

- 서버가 `reviewCount: 0`을 반환하면 유효한 리뷰 없음 상태로 처리합니다.

### View Model

`useMypagePage`는 세 query 결과와 MVP 고정값을 조합해 화면용 summary를 만듭니다.

```ts
type MypageSummary = {
  nickname: string
  profileImageUrl?: string | null
  availablePoint: number
  myReviewCount: number
  savedRestaurantCount: number
}
```

찜한 식당 count는 `GET /api/v1/users/me/saved-restaurants/count`로 조회하고 `createMypagePrimaryMenuItems`에 전달합니다. 유효한 0 이상의 정수만 허용하며 응답 누락이나 잘못된 값은 오류로 처리합니다.

### Mutation

- 마이페이지는 `useLogoutMutation`으로 로그아웃을 요청합니다. 성공 시 전체 Query 캐시와 인증 세션을 정리하고 `ROUTES.loginRequired`로 이동합니다.
- 프로필 수정 mutation은 프로필 수정 페이지가 담당합니다. 서버 변경 후 내 정보와 프로필 요약 캐시를 무효화합니다.
- 회원탈퇴 mutation은 회원탈퇴 페이지가 담당합니다. 요청 중 중복 제출과 화면 이탈을 막고, 실패 시 동의를 유지하며, 완료 시 세션과 캐시를 정리합니다.

## State

`useMypagePage`에서 관리합니다.

local state:

- `isComingSoonOpen`

server state:

- 사용자 닉네임
- 프로필 이미지
- 사용 가능 포인트
- 마이 리뷰 개수
- 찜한 식당 개수

derived state:

- 포인트 표시 문자열
- primary menu item 목록
- menu section 목록
- 내부 route navigation handler

## Navigation

내부 이동:

- 마이 리뷰: `ROUTES.myReviews`
- 프로필 수정: `ROUTES.profileEdit`
- 공지사항: `ROUTES.notices`
- 이용약관: `ROUTES.terms`
- 회원탈퇴: `ROUTES.withdrawal`

외부 이동:

- 문의하기: `HASHI_KAKAO_CHANNEL_URL`
- 개선 제안: `HASHI_KAKAO_CHANNEL_URL`

외부 링크 처리 기준:

- URL이 확정된 외부 메뉴는 `a`로 렌더링하고 `href`, `target="_blank"`, `rel="noreferrer"`를 사용합니다.
- 외부 URL은 `mypageMenu` 상수에서 관리하며, URL 확정 시 상수만 교체합니다.

후속 작업:

- 포인트 화면 이동
- 로그아웃 API 운영 환경 배포 확인

메뉴 동작:

- 내가 찜한 식당: `/saved`로 이동
- 로그아웃: API 성공 후 인증 정보와 캐시 정리, `ROUTES.loginRequired`로 replace 이동
- 회원탈퇴: `ROUTES.withdrawal` 이동

## Component Mapping

HDS component:

- `Avatar`: 프로필 이미지와 guest fallback을 담당합니다.
- `Button`
- `Dialog`

HDS icon:

- `NextIcon`
- `SmileIcon`

shared component:

- `ComingSoonDialog`
- `LoadingScreen`

page-local components:

- `MypageProfile`
- `MypagePointSummary`
- `MenuButton`
- `MypageMenuSection`
- `MenuItem`

page-local api:

- 없음

hooks:

- `useMypagePage`

feature api:

- `features/point/api/getMyPointBalance`
- `features/point/hooks/useMyPointBalanceQuery`
- `features/review/api/getMyReviewCount`
- `features/review/queries/useMyReviewCountQuery`
- `features/user/api/getMyProfileSummary`
- `features/user/hooks/useMyProfileSummaryQuery`
- 저장 식당 수 API는 `pages/mypage/api/getMySavedRestaurantCount`에 두며, 조회와 세션 구독은 `useMypagePage`에서 관리합니다.

constants:

- `mypageMenu`
- 외부 링크 URL 상수

types:

- `MypageSummary`
- `MypageMenuItem`
- `MypageMenuAction`
- `MypageMenuSection`

## Layout Policy

- 마이 페이지는 `BottomNavigationLayout` 아래에서 렌더링합니다.
- 페이지 내부에서 하단 네비게이션을 직접 렌더링하지 않습니다.
- 본문은 하단 네비게이션에 가려지지 않도록 `app-mobile-bottom-nav-content` 기준을 사용합니다.
- 화면 좌우 padding은 디자인 기준에 맞춰 page root에서 관리합니다.
- 상단 별도 Header는 없습니다.
- 서비스 이용과 계정 영역은 같은 `MypageMenuSection` 레이아웃을 재사용합니다.

## Empty / Loading / Error State

### Loading

- 마이페이지 필수 query 중 하나라도 pending 상태이면 `LoadingScreen`을 표시합니다.
- API 응답이 오기 전에는 `DEFAULT_MYPAGE_SUMMARY`를 실제 사용자 데이터처럼 렌더링하지 않습니다.

### Error

- 마이페이지 query 실패는 전역 QueryClient error policy를 따릅니다.
- 5xx, 네트워크 오류, timeout, 예상하지 못한 에러는 `AsyncBoundary`로 전달합니다.
- 마이페이지 필수 query 중 하나라도 실패하면 페이지 hook에서 해당 error를 throw해 `AsyncBoundary`로 전달합니다.
- 4xx API 에러도 마이페이지에서는 fallback 값을 실제 사용자 데이터처럼 보여주지 않고 `AsyncBoundary`로 전달합니다.
- endpoint 함수의 fallback 정규화는 API 요청이 성공했지만 응답 값이 비어 있는 경우에만 사용합니다.
- 찜한 식당 수 요청 실패 또는 응답 계약 위반도 `AsyncBoundary`로 전달하며 `0`으로 숨기지 않습니다.

### Empty

- 마이 페이지 자체 empty state는 없습니다.
- 값이 없는 항목은 아래처럼 처리합니다.
  - 프로필 이미지 없음: HDS `Avatar`의 guest fallback
  - 포인트 이력 없음: 유효한 `{ balance: 0 }` 응답을 `0 P`로 표시
  - 리뷰 없음: 서버의 유효한 `reviewCount: 0` 응답을 `0`으로 표시
  - 찜한 식당 없음: 서버의 유효한 `savedRestaurantCount: 0`을 `0`으로 표시

## Accessibility

- 프로필 이미지는 사용자 식별이 목적이면 닉네임 기반 alt를 제공합니다.
- 단순 장식 이미지면 `alt=""`로 처리합니다.
- 메뉴 항목은 `button` 또는 `a`로 구현합니다.
- 내부 route 이동은 `button` + navigate 또는 `Link`를 사용합니다.
- 외부 링크는 `a`를 사용하고, 새 탭으로 열 경우 `rel="noreferrer"`를 포함합니다.
- 메뉴의 우측 카운트는 시각 정보뿐 아니라 텍스트와 함께 읽혀도 의미가 통하도록 구성합니다.
- 프로필 수정 버튼은 `/profile/edit`로 이동해야 합니다.

## Test Plan

- `pnpm --filter @hashi/client typecheck`
- `pnpm --filter @hashi/client lint`
- `pnpm --filter @hashi/client exec vitest run src/pages/mypage/MypagePage.test.tsx`
- 마이 페이지가 `/mypage`에서 렌더링되는지 확인
- 하단 네비게이션의 `마이` 탭이 active인지 확인
- `GET /api/v1/users/me/profile-summary` 결과의 닉네임과 프로필 이미지가 표시되는지 확인
- 프로필 이미지가 없을 때 fallback 이미지가 표시되는지 확인
- `GET /api/v1/points/me` 결과의 `balance`가 `7,000 P` 형식으로 표시되는지 확인
- `GET /api/v1/points/me` 결과가 `{ balance: 0 }`이면 `0 P`로 표시되는지 확인
- `GET /api/v1/points/me` 결과가 `null`이거나 `balance`가 없으면 계약 위반 오류를 `AsyncBoundary`로 전달하는지 확인
- `GET /api/v1/reviews/me/count` 결과의 `reviewCount`가 마이 리뷰 count로 표시되는지 확인
- 서버의 `savedRestaurantCount`가 내가 찜한 식당 count로 표시되는지 확인
- 저장 수 응답이 null이거나 값이 누락·잘못된 경우 `0` 대신 오류 화면을 표시하는지 확인
- 내가 찜한 식당 클릭 시 `/saved`로 이동하는지 확인
- 마이 리뷰 클릭 시 `/my-reviews`로 이동하는지 확인
- 문의하기/개선 제안 클릭 시 카카오톡 채널이 열리는지 확인
- 공지사항 클릭 시 `/notices`로 이동하는지 확인
- 이용약관 클릭 시 `/terms`로 이동하는지 확인
- 프로필 수정 버튼 클릭 시 `/profile/edit`로 이동하는지 확인
- 계정 섹션에 로그아웃과 회원탈퇴가 노출되는지 확인
- 로그아웃 성공 시 로그인 화면 이동 및 세션 종료, 실패 시 세션 유지와 오류 안내 확인
- 회원탈퇴 클릭 시 `/withdrawal`로 이동하는지 확인
- 각 query 실패 시 해당 오류를 `AsyncBoundary`로 전달하는지 확인

## Open Questions

- 없음.

## HASHI-279 서비스 알림

서비스 이용 메뉴에 서비스 알림을 추가하며 ROUTES.notificationSettings(`/notification-settings`)로 이동한다. 대상 화면은 비회원도 직접 접근 가능한 public route다. 토글은 로컬 퍼블리싱 상태이며 서버 설정 저장은 후속 연동한다.
