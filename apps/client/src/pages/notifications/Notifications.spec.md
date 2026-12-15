# Notifications

## Purpose and scope

소식 알림과 서비스 공지의 목록·상세·예외 상태를 퍼블리싱하고 홈 진입 및 기존 목적지 이동을 연결한다.
API·서버 읽음 저장·홈 미읽음 표시·푸시·알림 설정은 후속 범위다.

## Sources

- HASHI-PLAN `3ac2f43`: `02_PRODUCT_SPEC/SPRINT2/NEW_FEATURES/NOTIFICATION_NEWS/NOTIFICATION_NEWS.md`, `NOTIFICATION_NOTICE/NOTIFICATION_NOTICE.md`.
- [Figma 알림](https://www.figma.com/design/UHaom01PvoRx2wRCYa1kS1/Hashi.kr?node-id=11954-53233): 소식 목록 `11954:53234`, 읽음 `12109:79738`, 빈 상태 `11954:53444`, 비회원 `12115:10240`, 최초/추가 오류 `12115:65182`·`12115:65268`.
- 서비스 공지: 목록 `12109:23674`, 상세 `12109:78705`, 최초/추가 오류 `12115:66293`·`12115:66378`, 확인 불가 `12120:68934`.
- 사용자 전달 기획 답변에 따라 환불 완료는 예약 상세로 이동한다. Figma의 이동 없음 표기를 대체한다.
- 소식 문구와 실패 알림 구분은 최신 HASHI-PLAN `0a9873f`의 `NOTIFICATION_NEWS.md` 4.1·5.5절을 따른다. 일반 예약 실패는 추천 식당이 0개여도 `다른 시간으로 다시 요청하거나 추천 식당을 확인해 보세요.`를 사용한다.

## Route and layout

- `ROUTES.notifications`: `/notifications`, `lazyPages.notifications`, `appRoutes` public route, guard 없음.
- `RootLayout` 아래의 `BottomNavigationLayout` 공통 라우트 그룹에 둔다. 홈 종 아이콘에서 진입한다. 기존 마이페이지 공지 `/notices`와 별도로 유지한다.
- 기본 탭은 소식. `?tab=notice`는 서비스 공지, `?tab=notice&notice=1`은 목 상세를 연다. 실제 상세 URL은 API 연동 시 확정한다.
- 비회원 소식에만 홈이 활성화된 84px 하단 내비게이션을 표시한다. 회원 소식·서비스 공지·공지 상세에는 표시하지 않는다.
- 목록 뒤로가기는 이전 화면, 직접 진입은 홈 replace. 공지 상세 복귀 시 서비스 공지 탭·불러온 개수·스크롤을 유지한다.
- 기기 상태바 45px와 화면 모서리는 웹에서 그리지 않는다.

## Requirements

### 소식 알림

- 15종 표시·시간·목적지 계산 및 패널 계약은 `components/NotificationNews.spec.md`를 따른다.
- 일반 예약 실패는 대안 화면으로, 대안으로 제시한 식당의 예약 실패는 `예약에 실패했어요`와 `[{식당명}] 요청하신 식당에 예약을 시도했지만, 예약이 어려워요`를 표시하고 예약 상세로 이동한다. 대안 식당 실패에는 기존 CalendarCancelIcon을 사용한다. `alternativeReservationUnavailable`은 퍼블리싱 표시 모델이며 서버 타입·실제 발송 조건을 확정하지 않는다.
- 일반 비회원은 로그인 유도와 기존 카카오 로그인 시작 기능을 이용하고 `/notifications`로 복귀한다. 일반 회원은 API 미연결 준비 안내를 본다.
- 개발 fixture 선택은 읽음 표시 후 기존 예약 상세·리뷰 작성·마이페이지 라우트로 이동한다. 목 ID는 실제 예약이 아니며, 유효하지 않은 예약은 기존 상세의 404로 처리한다.
- 일반 예약 실패는 `/reservations/:reservationId/alternatives`로 이동한다. 대안 조회 결과에 따라 같은 경로에서 만료 여부를 안내한다. 입금 안내는 기존 `/reservations/:reservationId/payment`를 유지한다.
- 예약 상세는 `fromNotifications: true` 진입 시 알림으로 돌아간다.

### 서비스 공지

- 비회원도 조회하며 조회 후 읽음 처리하지 않는다. 로그인 사용자는 상세를 볼 때 읽음 처리하고, 읽은 항목도 다시 선택할 수 있다.
- 공지/이벤트/업데이트 배지, 한 줄 제목 말줄임, 최초 게시일 또는 마지막 수정일을 표시한다. 최초 게시일 최신순·10개씩 추가 표시하며 수정으로 정렬을 바꾸지 않는다.
- 상세는 제목·날짜·서식 본문·링크·첨부 이미지 순서다. 기존 본문 및 확대 뷰어를 재사용하고 원본 비율·이미지 순서를 유지한다.
- 내부 보호 링크의 로그인 유도·원래 목적지 복귀는 기존 auth guard와 OAuth redirect를 재사용한다. 외부 링크는 새 탭에서 연다.
- 최초/상세 조회 오류는 `정보를 불러오는 중 문제가 발생했어요.`와 `다시 시도하기`. 추가 오류는 기존 목록을 유지하고 하단에 재시도를 표시한다.
- 삭제·게시 중단된 공지는 `확인할 수 없는 공지예요` 토스트를 표시하고 목록에서 제거한다. 빈 목록 화면은 기획상 제외다.

## State and data ownership

- query/mutation 없음. 페이지 전용 `data/` fixture와 실제 auth 상태를 구분한다.
- URL: `tab`, `notice`. local: 탭별 표시 개수·읽음 ID·스크롤, 확인 불가 공지 ID, 이미지 뷰어 상태.
- 표시 상태 commit과 페이지 스크롤 변경마다 sessionStorage에 저장하고 소식 선택 직전 읽음 변경도 보관한다. 일반 목록 이탈·브라우저 뒤로/앞으로를 포함해 최근 20개 history entry를 분리하고 동일 entry key·auth session version·회원 여부의 POP 복귀에서만 복원한다. 새 PUSH 진입은 초기화한다.
- 원본 알림·인증 정보는 저장하지 않으며 저장소 오류가 이동을 막지 않는다. 서버 읽음 저장을 대체하지 않는다.
- DEV 검수: `previewNews=list|read|empty|guest|loading|error|more-error|long`, `preview=error|more-error|detail-error|unavailable`, `previewUser=member`.
- `previewUser`는 표시 검수만 바꾸며 실제 인증 guard를 우회하지 않는다. 소식 fixture는 production에서 제외한다. 기존 서비스 공지 fixture의 일반 경로 노출은 유지한다.

## Component boundaries

- page: URL·상태·이동 조립. page-local `components`, `hooks`, `data`, `types.ts`, `utils`.
- `features/notification/components`: 공통 헤더·탭·오류. 계약은 `NotificationLayout.spec.md`를 따른다.
- `app/layout/BottomNavigationLayout`: 기존 공통 하단 메뉴·이동 로직을 유지하고 알림 경로의 비회원 소식에서만 홈 선택값·84px 높이를 적용한다. 회원 소식·공지·상세는 메뉴와 전용 하단 여백을 추가하지 않는다. 페이지는 하단 메뉴나 app/layout을 import하지 않는다.
- `features/notice/components`: 기존·신규 공지에서 재사용하는 본문·첨부 이미지·확대 뷰어. 내부 링크 이동 전 콜백으로 표시 상태를 보관한다.
- HDS의 Header·Tabs·IconButton·Button·LoadErrorIcon을 재사용한다. HDS public API 변경 없음.
- 제품 자산은 기존 HDS/shared를 우선 재사용한다. 소식 아이콘은 HDS 컴포넌트를 재사용하며 공지 예시 이미지는 `shared/assets/images/notifications/notice-example.png`에 둔다.

## Verification

- client lint·typecheck·test·build, `git diff --check`.
- 목록 10개씩 추가 조회, 비회원/회원 읽음, 탭·상세·목적지 복귀, 최초/추가/상세 오류 재시도, 확인 불가 토스트를 확인한다.
- 320/393/430px에서 긴 제목·본문, 이미지 로드, 고정 영역·하단 내비게이션, 가로 overflow를 확인한다.
- production JS에 소식 fixture와 개발 검수 문구가 포함되지 않는지 확인한다.
- 실제 OAuth 로그인 성공과 운영 예약 데이터는 별도 통합 검수 대상이다. 실행 결과와 전체 테스트의 간헐적 지도·라우터 실패는 PR 검증 기록에 남긴다.

## 이미지 뷰어 리뷰 반영

- 공통 이미지 뷰어는 HDS Dialog로 최상위에 표시해 고정 헤더 조작을 차단한다. 키보드 포커스를 내부에 유지하며 Escape·닫기 후 첨부 버튼에 복원한다.
- 검수용 첨부 이미지의 크기는 원본과 같은 256×256이다. 샘플 교체 시 실제 원본 크기도 함께 갱신한다.
