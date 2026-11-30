# HASHI-152 SEO develop 통합 및 지도 대표 페이지 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** SEO 브랜치에 최신 develop을 반영하고 리뷰에서 재현한 오류를 수정하며 대표 /map URL을 색인한다.

**Architecture:** 최신 develop의 화면·인증·HDS 경계를 유지하면서 공통 SEO builder와 프리렌더 파이프라인을 연결한다. /map은 고정 대표 설명과 공개 탐색 링크를 제공하며 개인 컬렉션·좌표·필터 결과를 HTML이나 구조화 데이터에 저장하지 않는다. 지도 카드에는 기존 패널 동작을 유지하는 실제 식당 상세 링크를 제공한다.

**Tech Stack:** pnpm, Node.js 22, React, Vite, Vitest, Playwright.

**Spec:** docs/architecture/seo.md, apps/client/src/pages/map/MapPage.spec.md

## Global Constraints

- 현재 원본 작업 폴더의 미커밋 변경을 건드리지 않는다.
- docs/를 source of truth로 유지하고 HDS 패키지에는 제품 SEO를 넣지 않는다.
- 새 API나 필터 URL을 만들지 않고 기존 공개 API만 사용한다.
- 404와 일시적 서버 오류를 구분하고 실패 시 기존 정적 head를 보존한다.
- 원격 push 및 배포는 이 작업에 포함하지 않는다.

## Review Focus

- 특수문자 $&, $`, $'와 HTML/JSON-LD escape 후 원문 보존.
- 최신 모든 route의 서버 rewrite와 runtime robots 정책 일치.
- 메뉴 503·네트워크 실패에서 noindex/404로 변경하지 않음.
- 지도 카드의 일반 클릭은 패널, 수정 키 클릭은 실제 상세 링크.
- 지도 개인 상태·API cursor·만료 좌표는 정적 산출물에 포함하지 않음.

## Task 1: 최신 develop 통합

- [x] 충돌은 최신 화면·API·HDS 구조를 유지해 해결하고 SEO 등록을 새 컴포넌트로 이식한다.
- [x] 최신 develop 인증 복원 gate와 route 정책을 유지하고 SEO snapshot 정리를 gate 안에서 연결한다.
- [x] 원본 브랜치 및 작업 폴더와 분리된 의존성으로 테스트한다.

## Task 2: 리뷰 오류 수정

- [x] HTML 치환 특수문자, 최신 route coverage, 메뉴 일시 오류 회귀 테스트의 실패를 확인한다.
- [x] 문자열 치환 callback, 전체 route 분류/rewrite, 성공 응답 한정 not-found 판정을 구현한다.
- [x] 관련 회귀 테스트가 통과하는지 확인한다.

## Task 3: 지도 대표 SEO

- [x] /map canonical·index·sitemap·정적 snapshot 및 개인 정보 제외 테스트의 실패를 확인한다.
- [x] createMapSeoPage를 build/runtime에 연결하고 기존 지도 UI를 유지한다.
- [x] 지도 식당 링크의 패널·새 탭 동작을 테스트하고 구현한다.
- [x] SEO 문서와 지도·메뉴·목록 spec을 동기화한다.

## Task 4: 검증 및 마무리

- [x] verify-api-integration과 manage-skills로 경계·검증 누락을 확인한다.
- [x] pnpm verify 및 관련 배포/SEO 산출물 테스트를 실행한다.
- [x] 가능하면 브라우저에서 /map과 식당 상세 링크를 확인한다.
- [x] 변경·문서 영향·실제 검증 결과와 제한을 보고한다.

## Verification Results

- 통합 기준: origin/develop `40b35307` (마무리 전 다시 fetch하여 동일한 tip 확인).
- Node.js 22에서 `pnpm install --frozen-lockfile` 성공.
- `TURBO_ENV_MODE=loose VITEST_MAX_FORKS=2 VITEST_MIN_FORKS=1 VITEST_MAX_THREADS=2 VITEST_MIN_THREADS=1 pnpm verify` 성공: 포맷, 전체 린트, 타입 검사, 클라이언트 1,511개·HDS 243개 테스트, 앱·패키지 전체 빌드.
- 기본 병렬 실행에서 기존 HASHI PICK 복원 테스트가 간헐적으로 10초를 초과했다. 동시 작업 수를 2로 제한한 전체 실행에서는 기존 10초 제한을 유지한 채 모두 통과했다. 테스트 제외나 timeout 설정 변경은 하지 않았다.
- 지도 Playwright E2E 26개 성공. 실제 Google Maps SDK가 허용되는 localhost origin에서 검사했으며, 별도 실행 설정은 git ignored scratch에만 두었다.
- CI scope 5개, preview deployment 4개, Lighthouse 보조 스크립트 21개 테스트 성공. 원격 배포나 Lighthouse 실측은 이 작업 범위에 포함하지 않았다.
- 실제 공개 API 빌드: 식당 82개·메뉴 301개·매거진 22개, sitemap URL 389개 생성.
- 389개 HTML의 canonical·robots·description·단일 h1·JSON-LD, 지도 개인정보 제외, service worker의 지도/sitemap precache 제외 검사 성공.
- 최신 develop 대비 `git diff --check` 성공, 미해결 충돌 없음. 최신 develop에 이미 있는 PDF 파일은 변경하지 않았다.
- 최종 별도 코드리뷰에서 발견한 동일 경로 재조회 실패 시 head 보존 문제는 회귀 테스트 RED → GREEN 및 재리뷰로 확인했다.
- SEO·라우팅·데이터 계층 문서와 관련 페이지 spec을 구현에 맞춰 갱신했다. 새 API나 agent skill 등록은 필요하지 않다.
