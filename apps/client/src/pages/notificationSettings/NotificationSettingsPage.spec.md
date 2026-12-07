# 알림 설정 / 최초 동의 UI — HASHI-279

## Purpose / sources

Figma UHaom01PvoRx2wRCYa1kS1 섹션12129:56017. 설정12127:11530/11691/11739, 최초 동의12127:11291, 결과12198:54777/54771.
HASHI-PLAN c7d2b3a NOTIFICATION_SETTINGS의 기획을 따른다. 이번 티켓은 퍼블리싱이며 OS 권한·기기 등록·API 저장·실제 최초 실행 영속화를 구현하지 않는다.

## Route / access / layout

ROUTES.notificationSettings `/notification-settings`, lazyPages.notificationSettings, appRoutes public route, guard 없음. RootLayout 하위이며 BottomNavigationLayout 밖이다.
마이페이지 서비스 알림 메뉴에서 진입한다. 뒤로가기는 이전 화면, 직접 진입은 홈 replace다. 헤더75px, 화면 좌우20px, 기기 상태바/모서리는 구현하지 않는다.

## State / public API

features/notificationPreferences의 NotificationPreferencesControls는 value:{allNotifications,marketingConsent}, onChange(next)를 받는다. API를 호출하지 않는다. 토글은 role=switch, 접근 가능한 이름/aria-checked를 제공한다.
전체 알림 초기값ON, 광고 동의OFF. 두 값은 독립적이며 전체OFF에도 광고 동의는 유지되고 변경할 수 있다. 페이지 내 로컬 상태만 사용하며 재진입/새로고침 후 유지·서버 저장 성공을 가장하지 않는다.
개발 검수 `?previewPreferences=on-on|off-on|off-off|on-off`는 초기 조합만 선택한다. 일반/production에서는 기본값을 따른다.
안내 문구는 두 토글 및 OS 권한의 관계를 항상 설명한다. Figma의 `알림를` 오타는 `알림을`로 수정한다.

## First-consent UI / ownership

NotificationConsentDialog({open,onAccept(marketingConsent),onDecline})는 제어형 구성이다. 기본 광고 미선택, 괜찮아요는 광고 선택 값을 전달하지 않으며 받을게요는 체크 상태를 전달한다. 바깥 클릭/Escape로 닫지 않으며 닫기는 두 액션을 통해 호출부가 소유한다.
NotificationConsentResult({result,now,onClose})는 granted/denied/dismissed 결과를 표시한다. 동의는 한국 시간 기준 당일 날짜, 거부는 설정 변경 안내를 제공한다. 미선택은 토스트가 없다. 1500ms 후 종료한다.
브라우저 뒤로가기 차단·앱 최초 실행/재설치 판단·광고 동의 저장 및 기기 권한 결과 처리는 네이티브/서버 연동 시 추가한다. 받을게요 이후 기기 권한 거부/미선택에도 광고 선택을 저장하는 책임은 향후 호출부에 있다.

## Preview / assets / boundaries

홈의 `?previewNotificationConsent=granted|denied|dismissed`에서만 모달과 결과를 검수한다. 개발 조건이 없는 일반 홈과 production에서는 모달을 자동 표시하지 않는다. 검수 어댑터는 OS 권한 요청·동의 저장을 수행하지 않는다.
Header/IconButton/BackIcon/Dialog/Button/Checkbox/HashiPickIcon/CheckIcon/NoteIcon를 재사용하며 새 이미지 자산은 추가하지 않는다. 모달은327px, 결과 토스트는68px이다. 기존 HDS Toast는60px 고정이므로 공용 토스트를 변경하지 않고 이 결과 안내의 제어형 표시만 feature가 소유한다.
도메인 UI는 feature, 경로·개발 검수·로컬 조립은 page가 소유한다. HDS public API 변경 없음.

## Verification

- 전체/광고 토글 독립성 및 네 가지 조합
- 기본 미선택·수락 값·거절 값 폐기·Escape 방지
- 동의 날짜 Asia/Seoul, 거부 안내, 미결정 무토스트, 일반 홈 미노출
- 관련 page/feature 테스트, 전체 pnpm verify, 320/393/430px 검수
- production dist에서 previewNotificationConsent UI 진입점 제외 확인

개발 동의 검수 중에는 기존 홈 로그인 안내를 함께 표시하지 않아 모달 중첩을 방지한다. 일반 홈의 기존 로그인 안내 흐름은 유지한다.

- develop 자산 정리 후 삭제된 경고 SVG 대신 기존 HDS NoteIcon을 사용한다. 결과 안내와 홈 검수 테스트를 최신 develop 환경에서도 확인한다.
