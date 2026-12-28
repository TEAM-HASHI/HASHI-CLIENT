# Page Spec: `NotFoundPage`

## 목적과 진입

- 존재하지 않는 URL(`*`)과 기존 상세 대상 없음 상태에서 오류 안내를 표시한다. 내부 오류 정보는 노출하지 않는다.
- 디자인 기준은 [Figma 404](https://www.figma.com/design/UHaom01PvoRx2wRCYa1kS1/Hashi.kr?node-id=11720-96739)다.
- 기획 기준은 HASHI-PLAN 원격 main `3ac2f43`의 `COMMON_NOT_FOUND`이며 2026-12-01 확인했다.

## 동작과 범위

- 오류 안내와 `홈으로 돌아가기` 버튼을 표시하며, 버튼 선택 시 기존 `ROUTES.home`으로 이동한다.
- 기존 앱 레이아웃과 하단 내비게이션을 유지한다.
- [Figma 천막 모션](https://www.figma.com/design/UHaom01PvoRx2wRCYa1kS1/Hashi.kr?node-id=11720-96442)의 상태 순서와 전환을 따라 화면이 표시되는 동안 반복 재생한다. 숫자와 상단 막대는 고정한다.
- 모션 감소 설정에서는 기존 정적 SVG를 표시한다. 화면을 벗어나면 그래픽이 제거되며, 다시 진입하면 반복 재생한다.
- 신규 API·라우트·의존성은 추가하지 않는다.

## 검증

- 기존 테스트로 오류 안내와 홈 이동을 검증한다.
- 좁은 화면의 넘침, 천막의 반복 재생과 고정 요소, 재진입 시 재생 및 모션 감소 시 정적 표시를 Figma·브라우저로 대조한다.

## SEO

- 최신 picture·감소된 모션 그래픽을 유지하고 PageSeo로 현재 경로의 404 title·canonical·noindex/nofollow를 등록한다.
- 페이지 테스트는 404 메타데이터와 모션 감소용 정적 이미지 분기가 함께 남아 있음을 확인한다.
