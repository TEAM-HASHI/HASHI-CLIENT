# 알림 설정 / 최초 동의 UI — HASHI-279

## Purpose / sources

Figma UHaom01PvoRx2wRCYa1kS1 섹션12129:56017. 설정12127:11530/11691/11739, 최초 동의12127:11291, 결과12198:54777/54771.
HASHI-PLAN c7d2b3a NOTIFICATION_SETTINGS의 기획을 따른다. HASHI-279 퍼블리싱에 HASHI-305 설정 API·최초 동의 연동을 추가한다. 설치 ID와 권한은 HASHI-302 RN 브리지를 사용한다.

## Route / access / layout

ROUTES.notificationSettings `/notification-settings`, lazyPages.notificationSettings, appRoutes public route, guard 없음. RootLayout 하위이며 BottomNavigationLayout 밖이다.
마이페이지 서비스 알림 메뉴에서 진입한다. 뒤로가기는 이전 화면, 직접 진입은 홈 replace다. 헤더75px, 화면 좌우20px, 기기 상태바/모서리는 구현하지 않는다.

## Data Dependencies / state

공유 API·query key·mutation·초기 안내 계약은 features/notificationPreferences/NotificationPreferences.spec.md를 따른다. RN 등록 성공 후 설치 ID 헤더로 GET/PUT을 호출하며 회원·비회원 모두 같은 설치 설정을 사용한다. 초기 로딩·조회 실패 재시도·저장 중 disabled·저장 실패 시 이전 값 유지와 다시 저장을 제공한다. OS 권한이 꺼져도 서버 전체 알림과 광고 동의는 각각 저장할 수 있다. 휴대폰 설정 연결과 복귀 시 상태 재확인을 제공한다.
브라우저에는 공통 일러스트 안내로 앱에서 변경할 수 있다는 메시지와 마이페이지의 `서비스 알림` 진입 경로를 표시한다. 설정 토글과 상세 권한 안내는 앱에서 표시한다. DEV의 명시적인 previewPreferences=on-on|off-on|off-off|on-off만 로컬 검수 토글을 사용한다.

OS 권한이 미결정이거나 거절 후에도 canAskAgain=true이면 ‘휴대폰 알림 허용’ 버튼에서 request-permission을 요청한다. 재요청할 수 없으면 기존 ‘휴대폰 알림 설정 열기’로 open-settings를 호출한다. 최초 안내를 거절해 완료 이력이 남은 설치도 설정에서 OS 권한을 요청할 수 있다. 이 동작은 서버 전체 알림·광고 동의와 최초 완료 이력을 바꾸지 않는다. 권한 요청 실패는 인라인 안내 후 명시적으로 재시도하며, 성공한 실제 기기 상태로 device 캐시를 갱신하기 전에 이전 조회를 취소한다.

## First-consent UI / ownership

홈에서 RN 설치 ID별 완료 이력을 조회한다. 최초 모달 두 액션 및 OS 실제 결과/광고 독립 저장/이력 저장 실패 정책은 공유 feature spec을 따른다. 완료 이력은 RN SecureStore에 저장하며 재설치 시 새 설치 ID로 다시 안내한다. 로그인 유도와 중첩하지 않는다.

## Preview / assets / boundaries

개발 환경에서는 홈의 `?previewNotificationConsent=granted|denied|dismissed`로 모달과 결과를 검수한다. 지원 앱의 일반 홈에서는 설치별 최초 완료 이력에 따라 모달을 표시한다. 일반 브라우저와 구버전 앱에서는 모달을 자동 표시하지 않는다. 검수 어댑터는 OS 권한 요청·동의 저장을 수행하지 않는다.
Header/IconButton/BackIcon/Dialog/Button/Checkbox/HashiPickIcon/CheckIcon을 재사용하며 새 이미지 자산은 추가하지 않는다. 모달은327px, 결과 토스트는68px이다. 기존 HDS Toast는60px 고정이므로 공용 토스트를 변경하지 않고 이 결과 안내의 제어형 표시만 feature가 소유한다.
도메인 UI는 feature, 경로·개발 검수·로컬 조립은 page가 소유한다. HDS public API 변경 없음.

## Verification

- 전체/광고 토글 독립성 및 네 가지 조합
- 기본 미선택·수락 값·거절 값 폐기·Escape 방지
- 동의 날짜 Asia/Seoul, 거부 안내, 미결정 무토스트, 일반 브라우저 홈 미노출·지원 앱 최초 노출
- 관련 page/feature 테스트, 전체 pnpm verify, 320/393/430px 검수
- production dist에서 previewNotificationConsent UI 진입점 제외 확인
- 최초 안내 완료 후 미결정/재요청 가능 권한 요청, 재요청 불가 설정 연결, 권한 요청 실패 후 재시도 및 서버 설정 독립성

개발 동의 검수 중에는 기존 홈 로그인 안내를 함께 표시하지 않아 모달 중첩을 방지한다. 일반 홈의 기존 로그인 안내 흐름은 유지한다.

- 알림 수신 거부 결과에는 HDS `WarningTriangleLightIcon`을 사용한다. 결과 안내와 홈 검수 테스트를 최신 develop 환경에서도 확인한다.
