# Page Spec: `MypagePage` — HASHI-272

## Purpose

- 로그인 회원이 프로필, 사용 가능 포인트, 리뷰 수와 서비스·계정 메뉴를 확인한다.
- 최근 본 식당은 이번 PR에서 UI를 완성하되 제품 메뉴·라우트를 연결한다. 계정 이력 API는 후속 작업이며 연결 전에는 목록 본문에 준비중 안내를 표시한다.

## Route

- `/mypage` (`ROUTES.mypage`), `AuthOnlyRoute`, `lazyPages.mypage`.
- `RootLayout`·`BottomNavigationLayout`에서 하단 마이 탭을 활성화한다. 비회원은 `ROUTES.loginRequired`로 이동한다.
- 최근 본 식당은 `/mypage/recent-restaurants`로 이동한다. 상세 계약은 [RecentRestaurantsPage](../recentRestaurants/RecentRestaurantsPage.spec.md)를 따른다.

## Requirements

- 프로필 이미지·닉네임을 표시하고 수정 선택 시 `ROUTES.profileEdit`로 이동한다. 이미지가 없거나 로드에 실패하면 기존 Avatar fallback을 사용한다.
- 포인트는 숫자를 구분해 표시하며 클릭 동작이 없다.
- 최근 본 식당 메뉴에는 수를 표시하지 않는다. 기존 찜한 식당 수 조회는 사용하지 않는다. 선택하면 전용 목록 화면으로 이동한다. 저장 기능은 하단 저장 탭에서 계속 사용할 수 있다.
- 마이 리뷰는 작성 수를 표시하고 `ROUTES.myReviews`로 이동한다.
- develop의 `MypageEventBanner`와 친구 초대 이동을 재사용한다. 현재 확정된 친구 초대 배너 한 장만 표시하며 보상은 최신 포인트 정책에 따라 `4000 포인트 받기`로 안내한다. 지급 정책과 목적지가 미확정인 Hashi Pick 2,000P 배너는 표시하지 않는다.
- 배너 선택 시 `ROUTES.friendInvite`로 이동한다. 기존 Carousel의 가로 탐색과 인디케이터 동작을 유지하고, 배너 한 장에서는 인디케이터가 숨겨진다. 이벤트 데이터 API가 연결되면 진행 중인 이벤트를 최대 5개 표시한다.
- 로그아웃은 기존 `useLogoutMutation`으로 요청하고 성공 시 인증 정보·전체 Query 캐시를 정리한 뒤 `ROUTES.home`으로 replace 이동한다. 로그아웃으로 도착한 홈에서는 로그인 안내 화면·모달·바텀시트를 표시하지 않는다.
- 요청 중 중복 로그아웃을 막는다. 실패하면 세션과 마이 화면을 유지하고 기존 오류 안내를 사용한다. 요청 후 인증 세션이 바뀌면 이전 응답으로 새 세션을 종료하지 않는다.
- 로그아웃 직후 홈 이동을 제외한 이후 홈 방문에는 기존 세션별 로그인 안내 정책을 유지한다.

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
- 서비스 알림: `ROUTES.notificationSettings` (`/notification-settings`). 기존 public route와 로컬 토글을 유지하며 서버 설정 저장은 후속 연동한다.
- 문의하기·개선 제안: 기존 `HASHI_KAKAO_CHANNEL_URL`을 새 탭으로 열고 `rel="noreferrer"`를 제공한다.
- 친구 초대: 이벤트 배너에서 `ROUTES.friendInvite`.
- 최근 본 식당: `ROUTES.recentRestaurants`. 로그아웃 성공: 홈 replace 이동.

## Component Mapping

- HDS Avatar·Carousel·Button과 기존 페이지 컴포넌트을 재사용한다.
- 마이 화면은 MypageProfile·MypagePointSummary·MenuButton·MypageEventBanner·EventBannerPointsIcon·MypageMenuSection을 조합한다.
- 조회·로그아웃은 기존 feature hook, 로딩은 기존 shared 화면을 사용한다.

## Accessibility

- 내부 이동·이벤트 배너·삭제는 button, 외부 링크는 a로 제공한다. 장식 이미지는 접근성 트리에서 제외한다.
- 최근 본 식당의 개별 삭제는 터치 제스처뿐 아니라 키보드로 접근하고 Escape로 닫을 수 있다.
- 헤더의 전체 삭제는 하나의 접근 가능한 버튼으로 제공한다. 배치용 중복 텍스트는 읽히지 않는다.

## Deferred Integration

- 계정 이력 조회·삭제·로그인 병합 API: 최신순 최대 50개를 10개씩 조회하고, 상세 기록·재방문 정렬·기기 간 동기화를 연결한다. 서버 삭제 실패는 실제 목록을 보존하고 재시도할 수 있게 한다.
- 연동 PR에서 다음 페이지 요청·추가 로딩·오류를 연결한다. 제품 코드에 확인용 fixture를 넣지 않는다.
- 기존 `/mypage/saved`와 컬렉션 복귀 경로는 기존 방문 이력·직접 접근 호환을 위해 유지한다. 정리는 별도 범위로 검토한다.
- 이벤트 배너 동적 데이터 연동은 후속 작업이다. 이미 동작하는 친구 초대 이동은 보류하지 않는다.

## Verification

- 필수 요약 로딩·조회 오류·잘못된 응답, 프로필 수정·리뷰·서비스 알림·친구 초대 이동, 최근 본 식당 목록 경로 이동을 검증한다.
- 로그아웃 성공 후 홈 replace 이동·로그인 안내 미노출과 기존 실패 시 세션 유지·이전 세션 응답 보호를 검증한다.
- 최근 본 식당 목록·빈 상태·오류·로딩, 재시도·뒤로가기·식당 선택·저장·개별 삭제·전체 삭제의 분리와 삭제 후 전달받은 빈 상태를 검증한다. 가로 사진 탐색·세로 스크롤이 삭제를 실행하지 않는지 확인한다.
- 공통 Header 텍스트 액션은 접근 가능한 이름의 중복 없이 기존 클릭 동작을 유지하는지 검증한다.
