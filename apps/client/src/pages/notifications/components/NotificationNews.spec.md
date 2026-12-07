# 소식 알림 패널 — HASHI-260

## Purpose / Sources

예약·리뷰·포인트 알림 15종의 표시와 선택 이벤트를 제공한다.
HASHI-PLAN 0a9873f NOTIFICATION_NEWS.md 및 Figma UHaom01PvoRx2wRCYa1kS1: 목록11954:53234, 읽음12109:79738, 빈 상태11954:53444, 비회원12115:10240, 최초 오류12115:65182, 추가 오류12115:65268, 대안 식당 실패12782:48653.

## Public API / ownership

`NotificationNewsPanel({ state, now, onSelect, onLogin, onRetry, onLoadMore })`.

- 상태는 guest/loading/error/success로 분리한다. success는 notifications/hasNextPage/isFetchingNextPage/isFetchNextPageError를 받는다.
- 호출부가 최신 조회 상태·epoch milliseconds인 now·정상화된 ISO createdAt을 주입한다. 서버 DTO를 임의로 정의하지 않는다.
- 조회만으로 읽음 처리하지 않는다. 읽은 항목도 선택 가능하며 onSelect에 원본 알림과 목적지를 전달한다. 서버 읽음 저장은 API 통합 시 연결한다.
- 환불은 예약 상세로 이동한다. 입금 요청·기한 안내는 awaiting일 때 입금 안내, paid/expired일 때 예약 상세다. 이미 작성한 리뷰의 요청은 예약 상세다.
- 일반 예약 실패의 본문은 추천 식당 유무와 무관하게 `다른 시간으로 다시 요청하거나 추천 식당을 확인해 보세요.`이며 대안 화면으로 이동한다. 대안 식당 예약 실패는 별도 표시 종류 `alternativeReservationUnavailable`로 구분하고 기존 CalendarCancelIcon과 예약 상세 목적지를 사용한다. 실제 API 타입과 발송 조건은 후속 연동에서 확정한다.
- 목록 순서와 발송 당시 문구는 입력 모델을 따른다. 10개 조회와 목록/탭 복귀 상태는 페이지 호출부가 소유한다.
- 추가 조회 중에는 오류 재시도 및 수동 추가 조회 버튼을 숨긴다. onLoadMore 호출부는 중복 요청을 차단한다.

## Layout / assets

공통 헤더·탭·오류는 features/notification을 재사용한다. 패널은 하단 내비게이션을 포함하지 않는다.
좌우20px·아이콘34px·간격12px·최소104px 행. 제목 한 줄 말줄임, 본문 줄바꿈, 날짜 열 고정. 읽음과 발송 시각을 접근 가능한 이름/설명으로 전달한다. 읽음은 Figma `12109:79738`에 따라 34px 원형 배경을 유지하고 내부 그림에만 opacity 30%를 적용한다. grayscale은 적용하지 않는다.
기존 CalendarIcon·MoneyIcon·MoneySmallIcon·empty.webp·KakaoStartButton을 재사용한다. 새 순수 그림은 HDS의 rawIcons → SVGR 생성 컴포넌트 → public export 경로를 따른다. 알림 종류별 선택과 읽음 스타일은 NewsNotificationIcon에 유지하고 HDS는 알림 타입·라우트·데이터에 의존하지 않는다. PNG 아이콘·SVG img·별도 자산 README는 추가하지 않는다.

Figma 원본: calendar-new 11954:53282, calendar-pending 11954:53273, calendar-check 12105:53127, warning-outline 11954:53300, clock-line 11954:53291, calendar-cancel 11954:53404, checklist 11954:53248, checklist-success 11954:53249, paper-plane 11954:53458. 24px 아이콘 슬롯과 리뷰/포인트 20px 그림의 우측 정렬, 빈 상태는 `11954:53444`의 PaperPlaneIcon 133×120, 탭 아래 144px·제목 간격 6px·본문 간격 12px와 14px regular 본문을 유지한다. 입금 2종은 MoneySmallIcon의 원본 16×16 viewBox를 유지하고 16px 그림을 24px 슬롯 중앙에 배치한다. viewBox를 24×24로 덮어쓰지 않는다. 임박 색상만 호출부에서 지정한다. 리뷰·포인트 그림의 우측 정렬은 유지한다.
Figma 회색 텍스트 대비 개선은 디자인 후속 검토 사항이다.

## Integration / preview

- HASHI-266: 소식 선택은 실제 기존 라우트로 이동하며, 목 데이터 ID는 실제 예약 ID가 아니다. 환불 완료의 목적지는 사용자 전달 기획 답변에 따라 예약 상세로 확정한다. 입금 안내/대안 추천은 라우트 구현 전까지 기존 준비 중 화면을 이용한다. API·새 목적지 화면은 추가하지 않는다.
- 비회원 소식 화면에는 기존 app 하단 내비게이션을 표시한다. 날짜는 최소 44px, 추가 조회 오류 여백은 100px으로 Figma에 맞춘다. 페이지 복귀 상태는 상위 NotificationsPage가 보관한다.

NotificationsPage가 유일한 route 진입점이며 useNotificationNews가 탭 전환 전후 읽음/표시 개수를 소유한다. 별도 HTML·React root·목적지 검수 페이지는 사용하지 않는다.
개발 환경의 `?previewNews=list|read|empty|guest|loading|error|more-error|long&previewUser=member`에서만 소식 fixture를 표시한다. guest 검수는 회원 여부와 관계없이 로그인 유도를 표시한다. more-error 검수는 Figma `12115:65268`처럼 기존 항목 6개·첫 항목 읽음 상태를 사용한다. 실제 페이지의 조회 개수 계약이나 입력 목록을 잘라 표시하는 정책은 변경하지 않는다.
선택 시 읽음 처리 후 기존 목적지 라우트로 이동한다. 목 ID는 실제 예약이 아니며 기존 대상 화면의 잘못된 ID/404 처리를 따른다. 일반 비회원은 실제 로그인 버튼과 /notifications 복귀 경로를 사용하며, 일반 회원에게는 API 준비 안내를 제공한다.
production에서는 previewNews와 news fixture를 사용하지 않는다. 실제 API·홈 빨간 점·푸시·서버 읽음·보관 만료·입금 안내 및 대안 추천 화면 구현은 후속 범위다.

## Verification

시간 경계·한국 날짜·15종 목적지·잘못된 날짜, 패널 상태·선택·접근성을 검증한다. 통합 페이지 테스트에서 일반 실패의 공통 문구와 대안 이동, 대안 식당 실패의 추가 조회·예약 상세 이동·읽음 복원, 로그인 복귀·탭 전환·읽음/페이지 보존·오류 재시도를 검증한다.
320/393/430px 검수, 전체 pnpm verify 및 production dist fixture 제외 검사를 수행한다. 기존 별도 preview 기준 검수 기록은 이전 커밋에 보존한다.

## 리뷰 반영

- 오류 UI는 패널에서 NotificationLoadError를 직접 사용하고 호출부의 renderError 대역은 제거한다.
- 수동 추가 조회 후 새로 추가된 첫 알림에 포커스를 옮긴다. 자동 추가 조회에서는 기존 포커스를 유지한다.
