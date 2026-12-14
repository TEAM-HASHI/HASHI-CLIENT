# 예약 수수료 입금 안내

- [HASHI-308](https://siksa.atlassian.net/browse/HASHI-308) · [Figma](https://www.figma.com/design/UHaom01PvoRx2wRCYa1kS1/Hashi.kr?node-id=13086-32862)
- 주소: `/reservations/:reservationId/payment`. 로그인 회원 전용이며 검색에 노출하지 않는다.
- 예약 상세 API에서 본인 예약의 식당, 방문 일정, 결제 금액(`amount`), 입금 기한(`paymentDeadline`)을 읽는다. 방문 일정은 일본 현지 시각, 입금 기한은 서울 시각 기준으로 오전·오후를 표시한다.
- 헤더와 앱 뒤로가기는 직접 진입 시 일반 예약 상세로, 알림에서 진입 시 이전 알림 목록으로 돌아간다.
- 입금 대기가 아니거나 기한이 지나면 일반 예약 상세로 돌아간다. 알림 진입 정보는 유지한다. 기한이 지났다고 클라이언트에서 예약을 취소하지 않는다.
- 카드 아래 두 줄의 안내는 Figma와 기획 명세의 첨부 이미지와 동일하게 표시한다. 문구는 예약 처리 로직을 바꾸지 않는다.
- 예약 상세 응답의 `depositAccount`에서 `bankName`, `accountNumber`, `accountHolder`를 읽는다. 셋 중 하나가 비어 있으면 계좌·예금주에 확인 필요를 표시하고 복사 버튼은 숨긴다. 정상 응답에서는 계좌번호만 복사하고 공용 토스트로 성공 또는 재시도 안내를 표시한다.
- 문의는 HASHI 카카오 채널, 홈 버튼은 홈으로 이동한다. 실제 푸시 발송과 딥링크 연결은 푸시 연동 범위다.
