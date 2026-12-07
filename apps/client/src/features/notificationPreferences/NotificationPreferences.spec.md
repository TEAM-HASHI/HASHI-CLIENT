# 알림 수신 설정 UI 계약 — HASHI-279

홈 최초 안내와 알림 설정 페이지가 사용하는 제품 도메인 UI다. 라우트·로그인·API·네이티브 권한·영속 저장은 호출부가 소유한다. 상세 기획/검증은 pages/notificationSettings/NotificationSettingsPage.spec.md를 따른다.

- NotificationPreferencesControls: value:{allNotifications:boolean,marketingConsent:boolean}, onChange(next). 두 값을 독립적으로 변경한다.
- NotificationConsentDialog: open, onAccept(marketingConsent:boolean), onDecline(). 최초 광고 동의false이며 거절 콜백에는 광고 선택을 전달하지 않는다. 부모가 두 액션으로만 닫는다. HDS alertdialog를 제어형으로 사용한다.
- NotificationConsentResult: result:granted|denied|dismissed, now:epochMilliseconds, onClose(). 수락은 Asia/Seoul 날짜, 거절은 설정 안내, 미결정은 표시 없음. HDS 기본 토스트1500ms와 동일한 표시 시간이며 이 도메인 디자인은68px이다.
- 기존 Header/Dialog/Button/Checkbox와 HDS/앱 아이콘만 재사용하며 HDS public API·자산 파일을 추가하지 않는다. Checkbox의12px 표시만 이 모달의 로컬 composition에서 조절한다.
- 동의/권한 저장 성공을 보장하지 않는 제어형 퍼블리싱이다. 실제 권한 결과와 저장 성공/실패는 후속 통합에서 주입한다.
