# 푸시 수신·클릭 연동 — HASHI-306

## Ownership / contract

HASHI-302 기기 등록, HASHI-305 수신 설정/최초 동의, HASHI-301 소식 API를 사용한다. 서버 FcmPushSender의 개인 소식 data notificationId/type/targetId와 공지 data type=SERVICE_NOTICE/targetId를 구분한다. ID는 양의 안전한 정수여야 하며 공지에는 notificationId를 만들지 않는다. 제목·본문·토큰·임의 URL을 웹에 전달하거나 저장하지 않는다. 공지 계약은 HASHI-SERVER docs/support/notices.md의 푸시 발송 계약을 따른다.

RN은 HASHIPush/1, hashi:push:v1 ready/ack 계약으로 현재 문서에 준비된 웹에 수신/클릭을 전달한다. HASHI-318에서 포인트 반환은 REFUND_COMPLETED의 선택적 `pointRefund: true`로 전달하며 웹은 마이페이지로 이동한다. 기존 앱에서 전달된 해당 필드 없는 REFUND_COMPLETED는 예약 상태를 확인한다. 클릭은 완료 ACK 전까지 RN 메모리에 보관해 콜드 스타트·인증 복원·로그인 후 재전달한다. 중복 SDK 이벤트를 분리해서 막고 가장 최근 사용자 클릭을 우선한다. 로그아웃은 이전 보류 클릭을 지운다.

## API Integration Map / navigation

| Trigger               | Action                                              | State/cache                                                                                                                                                           |
| --------------------- | --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 실행 중/복귀 수신     | 현재 인증 세션 notificationQueryKeys.session 무효화 | 수신만으로 읽지 않는다. 활성 목록·홈 미읽음만 재조회, 비회원은 보호 API 없음.                                                                                         |
| 공지 수신             | 현재 세션 noticeQueryKeys.session 무효화            | 비회원도 공개 공지만 갱신하며 개인 소식 목록·미읽음은 건드리지 않는다.                                                                                                |
| 공지 클릭             | /notifications?tab=notice&notice={targetId}         | 회원·비회원 공통 공개 상세 GET. 개인 소식 읽음 API·로그인 유도 없음. 상세 성공 또는 명시적 닫기·404 목록 복귀 후 원래 의도를 제거하고 ACK. 실패는 보류·명시적 재시도. |
| 클릭 후 인증 복원     | 알림 페이지에 최소 메타데이터 전달                  | 비회원은 기존 로그인 유도. RN에 보류하여 로그인 후 다시 연결.                                                                                                         |
| 인증된 클릭 선택      | 기존 useNotificationNews.onSelect 재사용            | 읽음 API와 현재 예약/리뷰 상태 조회, 목록 읽음·미읽음 캐시 갱신, 기존 목적지와 동일하게 이동.                                                                         |
| 선택 실패             | 오류/명시적 재시도 또는 소식 목록 보기              | 성공으로 ACK하지 않으며 늦은 응답·다른 계정·화면 이탈 시 이동 금지.                                                                                                   |
| 선택 완료/명시적 닫기 | 원래 entry의 클릭 의도·세션 표식 제거 후 ACK        | 뒤로/앞으로 이동이 클릭을 재실행하지 않는다. 이전 클릭 ACK가 최신 클릭을 지우지 않는다.                                                                               |

입금 안내는 `/reservations/:reservationId/payment`, 일반 예약 진행 불가의 대안 화면은 `/reservations/:reservationId/alternatives`, 대안 예약 실패는 `/reservations/:reservationId/failure`로 연결하며 현재 HASHI-301 resolver를 재사용한다. 임의의 두 번째 목적지 매핑을 만들지 않는다. 공유 onSelect의 push 모드는 읽음 5xx·네트워크·timeout 실패에서 목적지 조회·ACK를 보류하고 재시도 화면을 유지한다. 목록 모드의 일시 오류 후 이동 정책은 그대로 유지한다.

개인 소식 푸시 선택 실패 화면에서 탭을 바꾸면 선택한 탭 URL과 푸시 의도 제거를 한 번의 replace 이동으로 반영하고 현재 클릭을 ACK한다. 서비스 공지 탭 한 번으로 해당 목록을 표시한다.

## Verification

FCM 메타데이터·문서 검증, 브라우저/구버전 미지원, 수신 비읽음·캐시 갱신, 비회원 로그인 후 클릭 재전달, 중복 클릭, 초기 수신, 읽음/대상 조회 실패·재시도, 계정/문서/화면 변경, 복귀 시 재실행 방지를 테스트한다. 실제 Firebase/APNs 수신과 물리 기기의 실행 중·백그라운드·종료 상태는 네이티브 빌드 QA가 필요하다.

웹 history의 클릭 의도는 현재 문서 ID·인증 세션 버전·브리지에 보류 중인 최신 delivery ID가 모두 일치할 때만 처리한다. 새 클릭으로 대체되거나 ACK한 이전 클릭은 history 복귀나 늦은 응답으로 다시 실행하지 않는다. 계정 전환·문서 교체 후 이전 의도로 보호 API를 호출하지 않는다. 선택 토큰은 실제 entry 이탈 시 무효화하되 StrictMode effect 재실행에서는 같은 진행 중 요청을 유지한다. route 오류 boundary는 리스너와 분리하여 기존 페이지 오류가 새 푸시 진입을 막지 않는다.

공지 상세 푸시의 각 delivery는 기존 상세 query의 진행 중 요청을 공유하되 새 delivery마다 최신 상세를 다시 확인한다. StrictMode 구독 재연결로 취소된 요청은 Query의 현재 요청으로 다시 확인하고, 다른 문서·계정·클릭으로 바뀌거나 화면을 떠나면 늦은 성공을 ACK하지 않는다. RN은 웹 ready 전에 함께 받은 공지·소식 revision을 각각 보관하여 두 캐시 갱신을 모두 전달한다. received.scope=notice만 공지이며 scope가 없는 기존 앱 메시지는 소식으로 유지한다. 같은 pathname/search에서 새 유효 delivery가 오면 내부 route 오류 경계를 reset하며 hash만 바뀌는 경우는 유지한다.
