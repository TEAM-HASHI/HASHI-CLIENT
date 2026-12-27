# Page Spec: `MypagePage` — HASHI-272, HASHI-275

## Purpose

- 로그인 회원이 프로필, 사용 가능 포인트, 리뷰 수와 서비스·계정 메뉴를 확인한다.

## Route

- `/mypage` (`ROUTES.mypage`), `AuthOnlyRoute`, `lazyPages.mypage`.
- `RootLayout`·`BottomNavigationLayout`에서 하단 마이 탭을 활성화한다. 비회원은 `ROUTES.loginRequired`로 이동한다.
- 최근 본 식당은 `/mypage/recent-restaurants`로 이동한다. 계정 이력과 목록 동작은 [RecentRestaurantsPage](../recentRestaurants/RecentRestaurantsPage.spec.md)를 따른다.

## Requirements

- 프로필 이미지·닉네임을 표시하고 수정 선택 시 `ROUTES.profileEdit`로 이동한다. 이미지가 없거나 로드에 실패하면 기존 Avatar fallback을 사용한다.
- 포인트는 숫자를 구분해 표시하며 클릭 동작이 없다.
- 최근 본 식당 메뉴에는 수를 표시하지 않는다. 기존 찜한 식당 수 조회는 사용하지 않는다. 저장 기능은 하단 저장 탭을 사용한다.
- 마이 리뷰는 작성 수를 표시하고 `ROUTES.myReviews`로 이동한다.
- 어드민의 활성 이미지 배너를 응답 순서대로 최대 다섯 장 표시한다. 한 장일 때도 인디케이터가 보인다. 두 장 이상이면 3초마다 순환하고 직접 넘긴 뒤 다시 3초를 센다. 드래그와 키보드 포커스 중에는 멈추고 동작 줄이기 설정을 존중한다.
- 드래그 중 영역을 벗어나도 자동 순환은 멈춘 상태를 유지하고, 포인터를 놓거나 취소하면 다시 3초를 센다. 두 장 이상이면 배너 영역에 키보드로 포커스하고 좌우 방향키로 순환할 수 있으며, 링크가 없거나 동작 줄이기가 켜져 있어도 사용할 수 있다.
- 현재 출처와 HASHI 서비스 주소는 앱 안에서 열며 외부 http(s) 주소는 새 탭에서 연다. 주소가 없거나 올바르지 않으면 이동하지 않는다.
- 로그아웃은 기존 `useLogoutMutation`으로 요청하고 성공 시 인증 정보·전체 Query 캐시를 정리한 뒤 `ROUTES.home`으로 replace 이동한다. 로그아웃으로 도착한 홈에서는 로그인 안내 화면·모달·바텀시트를 표시하지 않는다.
- 요청 중 중복 로그아웃을 막는다. 웹 로그아웃에서 401과 함께 AUTH-001(유효하지 않은 토큰), AUTH-002(만료), AUTH-003(누락), AUTH-004(재사용)를 받으면 로컬 세션과 캐시를 정리하고 홈으로 이동한다. 서버 세션 폐기 여부는 단정하지 않는다. 그 외 실패하면 세션과 마이 화면을 유지하고 기존 오류 안내를 사용한다. 요청 후 인증 세션이 바뀌면 이전 응답으로 새 세션을 종료하지 않는다.
- 로그아웃 직후 홈 이동을 제외한 이후 홈 방문에는 기존 세션별 로그인 안내 정책을 유지한다.

## Data Dependencies

- 선택적 `GET /api/v1/event-banners`는 `eventBannerKeys.list()`로 로그인 세션별로 조회한다. 초기 로딩, 빈 목록, 오류는 배너만 숨기고, 로딩에 실패한 이미지는 제외한다. 운영자는 친구 초대 배너를 등록·활성화해야 한다.
- 서버 #358 기준 `banners[].bannerId/imageUrl/linkUrl`을 사용한다. OpenAPI의 동명 Item 충돌 해결 전까지 이 응답 타입만 페이지에서 정의한다.

## Data Contracts

| 기존 조회                              | 계약                                                                   |
| -------------------------------------- | ---------------------------------------------------------------------- |
| `GET /api/v1/users/me/profile-summary` | 유효한 nickname 필수. profileImageUrl은 미등록 시 null/undefined 허용. |
| `GET /api/v1/points/me`                | 숫자 balance를 availablePoint로 표시. 0은 유효한 응답.                 |
| `GET /api/v1/reviews/me/count`         | 숫자 reviewCount를 myReviewCount로 표시. 0은 유효한 응답.              |

- 필수 요약 응답이 모두 준비될 때까지 공통 LoadingScreen을 표시한다. 초기 fallback 값을 실제 사용자 데이터처럼 노출하지 않는다.
- 조회 실패·필수 필드 누락은 기존 AsyncBoundary로 전달하고 공통 재시도를 사용한다.
- 공통 Query 캐시의 30초 정책을 유지한다. 프로필 수정 후 내 정보·프로필 요약, 리뷰 작성·삭제 후 리뷰 수, 리뷰·예약 변경 후 관련 포인트 캐시 무효화는 기존 feature가 담당한다.

## State

- 서버 상태: 프로필 요약·포인트·리뷰 수와 조회 상태, 로그아웃 mutation 상태.

## Navigation

- 수정: `ROUTES.profileEdit`, 마이 리뷰: `ROUTES.myReviews`.
- 공지사항: `ROUTES.notices`, 이용약관: `ROUTES.terms`, 회원탈퇴: `ROUTES.withdrawal`.
- 서비스 알림: 앱은 `ROUTES.notificationSettings` (`/notification-settings`)로 이동한다. 브라우저는 마이페이지에서 이동하지 않고 Hashi 앱 안내 모달을 표시한다. 브라우저에서 설정 URL로 직접 접근하면 일러스트 안내 화면을 표시한다.
- 문의하기·개선 제안: 기존 `HASHI_KAKAO_CHANNEL_URL`을 새 탭으로 열고 `rel="noreferrer"`를 제공한다.
- 친구 초대: 이벤트 배너에서 `ROUTES.friendInvite`.
- 최근 본 식당: `ROUTES.recentRestaurants`. 로그아웃 성공: 홈 replace 이동.

## Component Mapping

- HDS Avatar·Carousel·Button과 기존 페이지 컴포넌트를 재사용한다.
- 마이 화면은 MypageProfile·MypagePointSummary·MenuButton·MypageEventBanner·MypageMenuSection을 조합한다.
- 조회·로그아웃은 기존 feature hook, 로딩은 기존 shared 화면을 사용한다.

## Accessibility

- 내부 이동·이벤트 배너는 button, 외부 링크는 a로 제공한다. 장식 이미지는 접근성 트리에서 제외한다.

## Verification

- 0·1·5·6장, 주소 없음, 외부 이동, 이미지 및 조회 실패, 3초 순환을 확인한다.

- 필수 요약 로딩·조회 오류·잘못된 응답, 프로필 수정·리뷰·서비스 알림·친구 초대 이동, 최근 본 식당 목록 경로 이동을 검증한다.
- 로그아웃 성공 후 홈 replace 이동·로그인 안내 미노출과 기존 실패 시 세션 유지·이전 세션 응답 보호를 검증한다.
