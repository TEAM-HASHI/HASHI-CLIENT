# Notifications — HASHI-289 / HASHI-301

## Purpose / Sources

서비스 공지와 소식 알림을 실제 API에 연결한다. HASHI-301은 소식 목록·선택 시 읽음·홈 미읽음 표시를 담당한다. RN 기기/권한/푸시 브리지·어드민·신규 입금/대안 화면은 별도 범위다.
HASHI-PLAN `8dd94df`의 NOTIFICATION_NOTICE, 최신 user OpenAPI의 NoticeListResponse/NoticeResponse를 따른다.
소식 표시·목적지 계약은 `components/NotificationNews.spec.md`, 알림 헤더·탭은 `features/notification/components/NotificationLayout.spec.md`를 유지한다.

## Route / access / layout

- `/notifications`: 기존 public route. 기본 탭은 소식이며 `?tab=notice`는 서비스 공지, `?tab=notice&notice={id}`는 실제 상세를 연다.
- 회원·비회원 모두 공지 조회 가능. 소식 알림과 서비스 공지 목록·상세에는 하단 내비게이션을 표시하지 않는다.
- 목록 뒤로가기는 이전 화면, 직접 진입은 홈 replace. 상세에서 뒤로가면 목록 진입 시 저장한 탭·조회 페이지 수·스크롤을 복원한다.
- 기기 상태바·모서리를 웹에서 그리지 않고 기존 RN 공통 레이아웃을 유지한다.

## Data Dependencies / API Integration Map

| UI        | API                                                            | Query / key                                                                 | 실행·오류·동기화                                                                                                                                                                                         |
| --------- | -------------------------------------------------------------- | --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 공지 목록 | `GET /api/v1/notices`, 첫 cursor 생략, 이후 서버 string cursor | `useNoticeInfiniteQuery` / `noticeQueryKeys.infiniteList(sessionVersion)`   | 공지 목록을 볼 때 실행. 10개씩 최신순, 서버의 hasNext/nextCursor 사용. 최초 오류는 로컬 재시도, 추가 오류는 기존 목록 유지.                                                                              |
| 공지 상세 | `GET /api/v1/notices/{noticeId}`                               | `useNoticeDetailQuery` / `noticeQueryKeys.detail(noticeId, sessionVersion)` | 유효한 선택 ID에만 실행. 목록에서 선조회하지 않고 매번 상세 진입 시 서버에 재조회. 회원의 새 조회 성공 후 이전 목록 요청을 취소하고 현재 세션의 해당 항목을 read=true로 갱신한 뒤 목록을 stale 처리한다. |

- 별도 읽음 mutation은 없다. 상세 GET 자체가 서버 읽음 기록을 수행한다. 비회원은 읽음을 저장하지 않는다.
- `NOTICE/EVENT/UPDATE`를 공지/이벤트/업데이트 배지에 매핑하고 `read`를 그대로 표시한다. 날짜는 기존 공통 formatter, 본문·링크·이미지 뷰어는 기존 notice feature를 재사용한다.
- 기존 `/notices`, `/notices/{id}`도 같은 notice feature의 세션별 query와 읽음 동기화를 사용한다.
- 세션 전환·로그아웃 시 기존 회원의 목록과 늦은 응답을 새 세션에 표시하지 않는다. 토큰 자체를 query key나 저장소에 넣지 않는다.

## UI states / navigation

- 일반 예약 진행 불가 소식과 푸시는 `/reservations/:reservationId/alternatives`로 이동한다. 대안 식당 예약 실패는 기존 `/reservations/:reservationId/failure`를 유지한다.

- 조회 전·진행 중은 기존 LoadingScreen, 최초·상세 실패는 `정보를 불러오는 중 문제가 발생했어요.`와 `다시 시도하기`를 표시한다.
- 추가 조회와 목록 재조회 중에는 하단 감지를 중지하고, 완료 후 다시 감지해 추가 조회가 멈추지 않도록 한다. 추가 조회 실패 시 기존 목록 아래 재시도를 제공한다. API가 빈 목록을 반환하면 기존 공지 화면과 같은 `등록된 공지사항이 없어요.` 문구만 표시하되, 비어 있는 캐시를 재조회하다 실패하면 오류·재시도를 제공한다.
- 잘못된 ID 및 현재 진입에서 확정된 상세 HTTP 404는 `확인할 수 없는 공지예요` 토스트를 한 번 표시하고 목록으로 replace한다. 해당 캐시 항목을 제외하고 목록을 갱신한다. 5xx·네트워크 오류를 삭제된 공지로 처리하지 않는다.
- 상세 뒤로가기·탭 전환은 이미 조회한 페이지를 유지한다. query cache가 만료된 POP 복귀는 저장한 페이지 수까지 cursor를 순차 재조회한 뒤 스크롤을 복원한다. 복원 중 추가 조회 오류는 목표 페이지 수·스크롤을 유지하고 재시도에서 임의로 목표를 늘리지 않는다.
- 본문 내부 링크 이탈 전 위치를 저장한다. 보호 링크의 로그인 복귀와 외부 링크 새 탭은 기존 공통 본문을 따른다.
- 서버 원본 데이터와 읽음 ID는 history 저장소에 기록하지 않는다. entry key·auth session version·회원 여부별 스크롤·조회 페이지 수만 보관한다. 10의 배수가 아닌 이전 검수 개수는 복원하지 않으며, 이전 읽음 ID를 새 저장에 복사하지 않는다.

## Boundaries / preview

- 공통 API·DTO·세션별 query·읽음 동기화: `features/notice`. API 함수는 request만 사용하고 Query·UI에 의존하지 않는다.
- 서비스 공지 페이지 모델과 조회 페이지 복원: `pages/notifications/hooks/useServiceNotices`, `utils/serviceNotices`.
- 기존 서비스 공지 fixture·샘플 이미지를 제거한다. 임의 preview 파라미터로 공지 서버 실패나 읽음을 가장하지 않는다.
- 소식의 runtime fixture와 `previewNews`/`previewUser` 검수 우회를 제거한다. 일반 회원은 실제 API, 비회원은 기존 카카오 로그인 유도와 소식 복귀 경로를 사용한다. Apple 로그인 제공은 별도 인증 작업이다.

## Verification

- Vitest: 실제 DTO 매핑·세 유형·회원/비회원 읽음, 캐시된 상세 재조회, 로그인/로그아웃 캐시 분리·늦은 응답, 최초/추가/상세 재시도, 비어 있는 캐시 재조회 오류, 재조회 중 하단 도달 후 추가 조회 재개, 중복 observer 방지, 삭제·잘못된 ID, 탭·상세·캐시 만료 POP 복원, 이미지 뷰어 포커스, 기존 소식 회귀.
- API wrapper: cursor 전달과 null 종료, signal 전달, 잘못된 페이지 계약·빈 성공 응답 거절.
- client lint·typecheck·test·build와 전체 `pnpm verify`. 페이지 테스트는 API 모듈을 모킹하며 실제 API 환경값에 의존하지 않는다.
- 320/393/430px에서 목록·상세와 고정 영역·이미지·오류 UI를 확인한다. 실제 회원 로그인과 기기 푸시는 별도 통합 검수 대상이다.

## HASHI-301 Data Dependencies / API Integration Map

| UI / 행동        | API                                                 | Key / 실행 조건                                            | 상태·동기화                                                                                                                                                                                                                                                                                                     |
| ---------------- | --------------------------------------------------- | ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 소식 목록        | GET /api/v1/notifications (size=10, 첫 cursor 생략) | notificationQueryKeys.list(sessionVersion), 회원+소식 탭   | useInfiniteQuery. 숫자 cursor를 그대로 전달하고 중복 cursor·항목을 차단. 최초/빈 캐시 오류는 전체 재시도, 추가/배경 오류는 목록과 하단 재시도 유지. 모든 목록 요청 중 하단 감지 중지 후 재개.                                                                                                                   |
| 홈 빨간 점       | GET /api/v1/notifications/unread                    | notificationQueryKeys.unread(sessionVersion), 회원 홈      | 서버 hasUnread만 사용. 홈 재진입·창 복귀 시 조회. 실패는 홈을 중단하지 않으며 이전 값이 있으면 유지. 기기 권한·알림 설정·공지 읽음과 독립.                                                                                                                                                                      |
| 개별 선택 읽음   | POST /api/v1/notifications/{id}/read                | 회원의 안 읽은 항목 선택만                                 | null 성공 허용. 성공 후 이전 목록/미읽음 요청 취소, 같은 세션 목록 항목 read=true, 목록 stale 및 미읽음 재조회. 부분 목록으로 hasUnread=false를 추측하지 않음. 실패 시 읽음 변경 없이 toast. 5xx·네트워크·timeout은 목적지 확인·이동을 계속하고, 4xx는 이동을 중단하며 재선택 가능. 이미 읽은 항목도 이동 가능. |
| 예약 알림 목적지 | 기존 `getReservationDetail`                         | 예약 상세·입금·리뷰로 이어지는 알림 선택 시 최신 상태 조회 | CANCELED면 예약 취소 목록. 입금 2종은 AWAITING_PAYMENT이며 paymentDeadline 이전이면 입금 안내, 그 외 예약 상세. 상세·입금·리뷰 이동 시 조회 결과는 기존 상세 캐시에 반영.                                                                                                                                       |
| 리뷰 알림 목적지 | 공통 `features/review/api/getReviewContext`         | 선택 시 연결된 예약이 취소 상태가 아니면 조회              | reviewable이면 현재 restaurantId의 리뷰 작성, 그 외 예약 상세.                                                                                                                                                                                                                                                  |

- 서버의 15종 type을 아이콘 종류에 매핑하되 title/body는 발송 당시 문자열을 그대로 표시한다. POINT_REWARDED는 targetId와 무관하게 마이페이지로 이동한다.
- 서버 NotificationService의 japanClock(Asia/Tokyo) LocalDateTime createdAt에 시간대가 없으면 +09:00으로 정상화하고, 명시적인 offset은 보존한다. 기기 현지 시간으로 임의 해석하지 않는다. 경과 시간은 분마다 갱신한다.
- 선택이 끝날 때까지 소식 행을 비활성화해 중복 제출을 막는다. 로그아웃·계정 변경·다른 entry/탭으로 이탈하면 이전 선택의 늦은 응답이 이동이나 새 세션 캐시를 변경하지 않는다.
- 이탈한 선택도 성공·실패 후 자신의 UI 잠금을 해제해 같은 history entry로 복귀할 때 재선택할 수 있다. 이전 요청의 완료가 새 선택의 잠금을 해제하지 않도록 선택별 token을 구분한다.
- 알림 자체가 404면 목록에서 제거·무효화하고 안내한다. 선택한 대상 조회의 403/404 또는 대상 ID 누락은 같은 public 경로의 새 history entry에서 기존 NotFoundPage를 표시한다. 브라우저 뒤로가기로 원래 목록 위치를 복원한다. 다른 조회 실패는 toast 후 현재 목록에서 재선택할 수 있다.
- 입금 안내는 `/reservations/:reservationId/payment`의 전용 ReservationPaymentInfoPage로 연결한다. 예약 대안·만료 안내는 기존 `/coming-soon` 연결을 유지하며 후속 화면/API 작업에서 아래 조건으로 같은 resolver의 목적지를 연결한다.
  - 수수료 입금 요청·기한 임박: 입금 대기이며 기한이 남으면 수수료 입금 안내, 입금 완료 또는 기한 경과 후에는 예약 상세.
  - 예약 진행 불가: 실패 시점부터 24시간 이내에는 대안 식당·시간 제시, 만료 후에는 만료 안내. 현재는 실패 시점 기반 만료 분기를 구현하지 않았다.
- HASHI-318 및 HASHI-PLAN `669c0b9` §4·§5.4에 따라 사용자 취소·식당 사정 취소·입금 기한 경과 취소는 대상 ID 없이도 `/my-reservations?status=CANCELED`로 이동한다. 기존 예약 알림도 선택 시 확인한 예약 상태가 CANCELED이면 같은 목록으로 이동한다. 예전 예약 접수·연락 중 알림의 최신 상태가 FAILED인 경우에도 취소 목록으로 이동한다. 예약 실패 2종은 각 실패 목적지를 유지한다.
- 포인트 반환은 `/mypage`로 이동한다. 서버에서 현금 환불과 포인트 반환에 모두 REFUND_COMPLETED를 사용하므로 알림 제목 `사용한 포인트가 반환됐어요` 또는 모바일 브리지의 `pointRefund`로 포인트 반환을 구분한다. 포인트 반환·포인트 지급·취소 3종은 목적지 확인을 위한 예약 상세 조회 없이 이동한다.
- query cache가 만료되면 저장한 페이지 수까지 순차 조회 후 스크롤을 복원한다. 복원 실패·탭 전환 중에도 목표 개수와 스크롤을 보존한다.
- 탭별 스크롤은 해당 탭의 목록에서만 저장한다. 서비스 공지에서 소식 탭으로 전환해 로딩·오류 화면의 스크롤이 0이 되어도 공지 위치를 덮어쓰지 않으며, 소식 조회가 진행 중이거나 성공·실패한 뒤 공지로 돌아오면 저장한 위치를 복원한다.

### HASHI-301 Verification

API 모듈/공통 request 모킹으로 비회원 요청 차단, 목록 조회 시 미읽음 유지, 15종 매핑, 시간대, 선택 성공, 읽음 503·네트워크·timeout 후 이동과 복귀 시 미읽음·재선택, 읽음 401/403 차단·404 제거, 읽음 503 이후 대상 403/404, 현재 입금·리뷰 상태, 중복 선택, 이탈한 읽음 성공·실패 후 같은 history entry 복귀와 재선택, 이전 완료 중 새 선택 잠금 유지, 로그아웃·늦은 목록 응답, 홈 재진입/읽음 후 미읽음 재조회, 추가 조회 실패, 캐시 만료/복원 중 탭 전환을 검증한다. 기존 공지 및 리뷰 작성 회귀도 실행한다. 실제 회원 로그인·RN 푸시는 별도 통합 검수다.

서비스 공지 → 짧은 소식 로딩 화면 → 서비스 공지의 회귀는 소식 조회 대기·성공·실패 세 상태에서 검증한다. jsdom에서는 짧아진 화면의 스크롤 제한을 모델링하고, 저장한 공지 위치와 실제 복원 결과를 함께 확인한다.

### 현재 대상 캐시 전달

선택 시 받은 최신 예약 상세/리뷰 context는 이동 대상 query cache에도 전달한다. 같은 세션에서 해당 목적지의 이전 GET을 취소한 뒤 최신 응답을 저장하여, 30초 이내의 오래된 cache가 방금 확인한 입금/리뷰 상태를 되돌리지 않도록 한다. await 취소 중 세션/entry가 바뀌면 cache를 쓰거나 이동하지 않는다. 리뷰 context API와 reviewContextQueryKeys는 features/review가 공유하며 기존 key 값은 유지한다.

## HASHI-306 푸시 선택

NativePushListener가 인증 복원 후 전달한 검증된 nativePush state를 소비한다. NotificationPushSelection은 metadata-only 선택 모델을 만들어 기존 useNotificationNews.onSelect에 전달한다. 현재 예약/리뷰 판단·캐시 갱신·목적지는 앱 내 항목과 동일하다. onSelect는 기본 목록 모드와 명시적인 push 모드를 구분한다. 목록의 읽음 일시 오류는 미읽음을 유지하며 이동을 계속하지만, push 모드는 실패를 반환하여 ACK 없이 명시적 재시도를 기다린다. 성공/닫기 전 ACK하지 않고, 원래 entry의 의도를 제거하여 POP 복귀가 자동 선택을 반복하지 않는다. 수신만으로 읽음 처리하지 않는다. 상세 계약/검증은 features/notification/NotificationPush.spec.md를 따른다.

SERVICE_NOTICE는 notificationId 없는 공지 targetId만 받고 기존 공개 상세 URL(`/notifications?tab=notice&notice={id}`)로 연결한다. 로그인 없이 상세를 볼 수 있고 회원 읽음 기록은 기존 상세 GET이 담당한다. 개인 소식 선택 컴포넌트·읽음 mutation은 실행하지 않는다. 상세 성공·명시적 뒤로가기·404 공지 목록 복귀에서 현재 delivery만 ACK하며 오류의 재시도 중에는 보류한다. 같은 공지에 새 delivery가 오면 상세를 다시 확인하고 늦은 이전 성공은 새 클릭을 완료하지 않는다.

개인 푸시의 읽음 API가 404를 반환하면 삭제된 알림 안내 후 현재 delivery를 ACK하고 소식 목록으로 복귀한다. 목적지 조회를 실행하지 않고 history 의도를 제거한다. 네트워크·5xx 실패는 ACK하지 않고 기존 재시도 화면을 유지한다.

### 수수료 입금 안내 경로

- `ROUTES.reservationPaymentInfo`: `/reservations/:reservationId/payment`. `getReservationPaymentInfoPath`로 URL을 생성한다.
- AuthOnlyRoute 아래의 실제 `ReservationPaymentInfoPage`를 사용한다. 이전 ComingSoon 임시 경로는 같은 URL을 가로채지 않도록 제거한다.
- 알림 선택 시 resolver가 최신 예약 상태·입금 기한을 확인하고, 그 응답을 예약 상세 캐시에 전달한다. 유효한 입금 대기 알림은 안내 화면, 입금 완료·기한 경과 알림은 예약 상세로 이동한다.
- 비회원 직접 진입은 로그인 안내를 따른다. Vercel은 private-noindex-shell로 rewrite하고 SEO는 `noindex, nofollow`를 적용하며 sitemap에 포함하지 않는다.
- 회귀 검증: 실제 입금 안내 화면의 라우터 렌더링, 비회원 차단, 입금 알림 2종의 상태별 이동, 취소 목록 및 실패 목적지.

### develop 실패 결과 통합

HASHI-307의 ALTERNATIVE_RESERVATION_FAILED는 `/reservations/:reservationId/failure`, 일반 RESERVATION_UNAVAILABLE는 기존 대안 안내 경로로 이동한다. 소식 API 테스트로 실패·환불·취소 유형의 이동과 읽음 상태 복귀를 검증한다.
