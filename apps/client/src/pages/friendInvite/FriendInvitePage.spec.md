# Page Spec: `FriendInvite`

Jira: [HASHI-290](https://siksa.atlassian.net/browse/HASHI-290) (2차 스프린트 친구 초대)

## Purpose

- 회원이 내 초대코드를 확인·복사하고 초대 링크를 친구에게 공유할 수 있게 한다.
- 디자인: Figma `Hashi.kr` > 2️⃣ 서비스 전체 화면 [2차 스프린트] > 마이 페이지 섹션 > `친구 초대 · 내 초대코드` (node-id 11609-239660, 공유 시트 11609-243674)
- 기획 명세: HASHI-PLAN `02_PRODUCT_SPEC/SPRINT2/NEW_FEATURES/MYPAGE_FRIEND_INVITE/MYPAGE_FRIEND_INVITE.md` (MYP-005), `04_POLICY/POINT_POLICY.md`

## Route

- path: `/friend-invite`
- path constant:
  - `ROUTES.friendInvite`
- route owner: `apps/client/src/app/router/routes.ts`
- layout: `RootLayout`
- access type:
  - `authOnly`
- guard:
  - `AuthOnlyRoute`
- lazy loading:
  - `lazyPages.friendInvite`
- bottom navigation:
  - no
- redirect:
  - unauthenticated: `/login-required`
- auth status:
  - uses `useAuthStatus`: no

## Location

- page path:
  - `apps/client/src/pages/friendInvite/FriendInvitePage.tsx`
- spec path:
  - `apps/client/src/pages/friendInvite/FriendInvitePage.spec.md`
- route registration:
  - `apps/client/src/app/router/path.ts`
  - `apps/client/src/app/router/lazy.ts`
  - `apps/client/src/app/router/routes.ts`

## Requirements

- [x] 상단 Header에 뒤로가기 버튼과 `친구 초대` 제목을 고정해 보여준다.
- [x] 소개 문구(`친구도 나도, 각각 4,000P`)를 보여준다. 친구가 유효한 초대코드로 가입을 완료하면 예약·결제와 무관하게 두 사람에게 각각 4,000P를 즉시 지급한다고 안내한다.
- [x] 이미 보상을 받은 친구가 탈퇴 후 90일이 지나기 전에 같은 전화번호로 재가입하면 양쪽 모두 보상을 다시 받지 못한다고 안내한다.
- [x] 내 초대코드와 `복사` 버튼을 보여주고, 누르면 서버가 준 `inviteCode`를 클립보드에 복사한 뒤 `코드가 복사되었어요!` 토스트를 띄운다.
- [x] `초대 링크 공유`를 누르면 서버가 준 `inviteLink`로 OS 공유 시트(`navigator.share`)를 연다. 공유가 성공하면 `전송이 완료되었어요!` 토스트를 띄운다. 사용자가 시트를 닫으면 복사나 토스트 없이 화면을 유지한다.
- [x] 공유를 지원하지 않거나 취소 외의 이유로 실패하면 초대 링크를 복사한 뒤 `링크가 복사되었어요!` 토스트를 띄운다.
- [x] 공유·복사 중에는 두 버튼을 모두 비활성화하고 같은 클릭에서 연속 호출돼도 작업을 하나만 실행한다. 성공·실패·취소로 작업이 끝나면 다시 사용할 수 있다.
- [x] 헤더/앱 뒤로가기, 화면 이탈 또는 인증 세션 변경 이후 이전 작업 결과는 토스트를 띄우거나 링크 복사를 새로 시작하지 않는다. 이미 시작한 OS 공유나 클립보드 쓰기를 취소할 수 있다고 보장하지 않는다.
- [x] 코드·링크 복사에 실패하면 `복사하지 못했어요. 다시 시도해주세요.` 토스트를 띄운다. 같은 버튼을 다시 눌러 재시도한다.
- [x] `포인트는 이렇게 받아요!` 3단계 안내를 보여준다.
- [x] 내 초대 정보를 `GET /api/v1/users/me/invite`(`features/friendInvite`)로 조회한다. 응답에 `inviteCode` 또는 `inviteLink`가 없으면 오류로 처리한다.
- [x] 조회 중에는 공통 `LoadingScreen`을 보여준다.
- [x] 조회 실패 시 공유·복사를 할 수 없고 공통 `AsyncBoundary` 오류 화면을 보여준다. 다시 시도하면 재조회한다. 인증 만료는 기존 공통 처리에 맡긴다.
- [x] 쿼리 키에 auth session version을 포함해 로그아웃·계정 전환 시 이전 회원의 코드가 보이지 않게 한다.
- [x] 마이페이지 이벤트 배너(`MypageEventBanner`)에서 이 페이지로 진입한다.

## Open Questions

- 초대 링크 형식은 서버가 정한다(`inviteLink`). 링크로 들어온 친구의 온보딩에 코드를 자동 입력할지는 미정이며 이 페이지 범위가 아니다.
- 복사 실패 안내는 기획서에 별도 문구가 없어 기존 재시도 안내를 유지한다.
- 토큰에 없는 Figma 값을 그대로 썼다: 설명 문구 색 `#737a7d`(가장 가까운 토큰은 `cool-gray-500` `#6b8692`), 초대코드 26px(타이포 토큰 최대 24px), 안내 제목 줄 높이 136%. 디자인 확인 후 토큰으로 바꿀 수 있다.
- RN 웹뷰에서 `navigator.share`가 동작하지 않으면 네이티브 브릿지가 필요하다. (범위 제외)

## Navigation

- entry: 마이페이지 이벤트 배너(`MypageEventBanner`)
- back behavior: 마이페이지 배너에서 진입했고 이전 기록이 있으면 헤더·앱 뒤로가기 모두 그 기록으로 돌아간다. iOS 앱 스와이프에서는 이전 화면 미리보기를 허용한다. 직접 진입 등 이전 기록을 사용할 수 없는 경우 `/mypage`로 replace한다.

## Component Mapping

- app shared: `LoadingScreen`, `AsyncBoundary`(오류 화면)
- HDS component: `Header`, `IconButton`, `Button`, `showToast`, `toastQueue`
- app shared: `PageFixedArea`, `copyTextToClipboard`
- feature: `features/friendInvite`(`useMyInviteQuery`)
- icon: `BackIcon`, `LinkIcon`·`CopyIcon`(토스트), page-local `components/InviteGuideIcons.tsx`의 `InviteLinkIcon`·`InviteCodeIcon`·`InvitePointCoinsIcon` (안내 3단계, Figma SVG를 React 컴포넌트로 옮김)

## SEO

- 사용자 전용 페이지이므로 noindex/nofollow이며 private noindex shell rewrite로 직접 진입·새로고침을 지원한다. sitemap에는 포함하지 않는다.

## Data Dependencies

- `useMyInviteQuery`: auth session version을 포함하는 `friendInviteQueryKeys.myInvite(version)`로 현재 회원의 초대 정보만 조회한다. API와 query key 계약은 유지한다.
- 조회 중·실패·성공 상태는 기존 로딩/AsyncBoundary/초대 정보 화면으로 표시한다.

## State

- 공유·복사 작업은 페이지 내부의 동기 잠금과 `isPending` 상태로 중복 실행을 막는다. 전역/HDS 상태로 승격하지 않는다.
- 작업 시작 시 auth session version을 캡처하고 완료·fallback 시 현재 페이지 수명과 세션을 검사한다.

## Verification

- 페이지 테스트: 코드·링크 복사, 공유 성공/취소/실패, 동시 클릭 잠금/해제, 화면 이탈 후 늦은 결과, 로그아웃·계정 변경 후 fallback 차단을 검증한다.
- API 모듈과 OS 공유/클립보드 경계를 모킹하며 실제 외부 메시지를 보내지 않는다.
