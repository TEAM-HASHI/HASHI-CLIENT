# 알림 수신 설정 및 최초 동의 — HASHI-305

## Purpose / sources

홈 최초 안내와 `/notification-settings`가 같은 설치별 수신 설정을 사용한다. HASHI-PLAN `02_PRODUCT_SPEC/SPRINT2/NEW_FEATURES/NOTIFICATION_SETTINGS/NOTIFICATION_SETTINGS.md`와 기존 HASHI-279 디자인을 따른다. 3번 작업 HASHI-302 위의 stacked 변경이며 푸시 수신·클릭·목적지 이동은 후속 5번 범위다.

## Data Dependencies / API Integration Map

| Trigger                    | Endpoint / input                                                | Conditions / UI / cache                                                                                                                                                                                                                                                                             |
| -------------------------- | --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 홈·설정 진입 / 앱 복귀     | RN get-state                                                    | HASHINotifications/1 지원 시 설치 ID·권한·등록 상태 조회. 초기 안내는 HASHINotificationConsent/1도 필요. 브라우저·구버전은 가짜 설치 ID를 만들지 않는다.                                                                                                                                            |
| 설정 조회 / 최초 수락 준비 | GET /api/v1/notification-devices/me/settings; X-Installation-Id | 등록 성공한 설치만 조회. 로그인 여부 무관. loading/오류·재시도, boolean 누락·malformed는 오류로 처리.                                                                                                                                                                                               |
| 설정 토글                  | PUT 같은 URL; pushEnabled, marketingConsent 모두 필수           | 서버 확인 후 표시. 저장 중 입력 차단, 실패 시 이전 값 유지·다시 저장. 저장 시작·성공 시 해당 설정 조회를 취소하고 완전한 성공 응답을 동일 query key에 setQueryData하여 재진입의 늦은 조회가 덮지 못하게 한다. 최초 수락도 공용 설정 저장 중에는 잠그고 실행 시 최신 캐시의 전체 알림 값을 보존한다. |
| 최초 받을게요              | 동일 PUT 후 RN request-permission                               | 기존 pushEnabled 유지·선택한 marketingConsent 저장. OS granted/denied/undetermined와 서버 두 설정은 독립. 저장 실패면 권한 요청·이력 완료 없음.                                                                                                                                                     |
| 최초 괜찮아요              | RN complete-consent                                             | 첫 거절은 광고 체크 폐기·설정 PUT·권한 요청 없음. 수락 저장 시도 후 권한/이력 오류로 재선택하여 거절하면 최신 pushEnabled를 유지하고 marketingConsent=false 저장 후 완료한다. 해제 실패는 모달을 유지하고 다시 거절할 수 있다.                                                                      |
| 최초 선택 완료             | RN complete-consent                                             | SecureStore의 설치 ID별 완료 이력. 성공 후에만 닫음. 실패 시 모달 유지·명시적 재시도.                                                                                                                                                                                                               |

API 계약은 client generated OpenAPI getSettings/updateSettings, HASHI-SERVER develop의 NotificationDeviceController/Service 및 NotificationDeviceAuthorizationTest와 대조했다. 설정은 계정이 아닌 설치 소유이므로 query key는 설치 ID를 포함하고 인증 세션과 무관하게 같은 설정을 사용한다. 서버는 OS 권한을 알지 못한다. 이력은 서버 필드를 가정하지 않고 RN이 소유한다.

## State / first consent

- 앱 설치 후 첫 홈에서 회원·비회원 공통으로 표시한다. 광고 선택 기본 false. 완료된 설치에는 재실행·로그아웃 후 다시 표시하지 않는다. 재설치로 설치 ID가 바뀌면 다시 표시한다.
- 최초 안내 확인/선택 중 로그인 유도와 중첩하지 않는다. 바깥·Escape·네이티브 뒤로가기는 기존 HDS alertdialog와 nativeNavigation 모달 정책으로 차단한다.
- 받을게요의 광고 선택은 OS 거부·미결정에도 저장한다. 처음부터 괜찮아요를 선택하면 광고 선택을 저장하지 않는다. 수락 저장 시도 뒤 오류가 나서 괜찮아요로 변경하면 광고 동의를 false로 저장하고 권한은 재요청하지 않는다. OS 미결정은 토스트 없음, 허용·거부는 실제 결과와 한국 날짜를 기존 결과 UI로 안내한다.
- 선택 처리 중 두 버튼·체크를 잠그고 연속 입력을 차단한다. 권한/서버/로컬 이력 오류를 성공으로 표시하지 않는다.
- 최초 이력 조회 오류는 홈에서 재시도 안내, 설정 조회 오류는 모달 내 재시도. 저장 실패 시 모달의 선택 상태를 유지한다. 저장 응답 대기 중 화면을 떠나면 뒤늦은 OS 권한 요청을 중단한다. RN AppState active의 hashi:notification-state-changed 이벤트 및 웹 focus/visibility 복귀 시 실제 권한을 재조회한다.
- 브라우저 설정 화면은 앱에서 변경할 수 있다는 안내만 표시한다. DEV의 명시적인 previewPreferences와 previewNotificationConsent는 API·기기 권한을 호출하지 않는 기존 검수 어댑터다.

## UI / ownership

NotificationPreferencesControls는 value:{allNotifications,marketingConsent}, onChange(next), disabled를 받는다. 서버 pushEnabled를 allNotifications에 대응하며 두 토글은 독립이다.
NotificationConsentDialog는 open/onAccept(marketingConsent)/onDecline 및 pending/acceptDisabled/errorMessage/onRetryLoad를 받는다. NotificationConsentResult는 granted/denied/dismissed와 Asia/Seoul 날짜, 1500ms 결과 표시를 유지한다.
API·query·mutation은 두 화면이 실제 공유하는 feature에, 화면 배치·경로는 page에 둔다. HDS public API와 자산을 추가하지 않는다.

## Verification

- 설치 ID 헤더·네 가지 독립 조합·malformed 응답
- 최초 괜찮아요의 체크 폐기 / 받을게요의 OS 3종 결과 / 저장·이력 실패 및 재시도 / pending 중복·뒤로가기
- 설정 loading·조회 실패·저장 실패·재시도, 브라우저 미지원
- RN 이력 재시작·재설치 및 bridge origin/document/expiry/replay 보호 회귀
- pnpm verify 및 iOS/Android 실기기 첫 실행·재실행·재설치·설정 복귀 QA. 실기기 OS 권한과 SecureStore 유지 검증은 네이티브 빌드가 필요하다.
