# HASHI-152 GitHub 리뷰 후속 반영 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** PR #139의 P1 서비스워커·평점 회귀를 해결하고 P2 초기 색인 범위와 운영 기준을 반영한다.

**Architecture:** navigation 요청은 네트워크의 Vercel 정적 HTML/404에 맡긴다. 식당 SEO 평점은 summary 응답만 사용하고 리뷰 UI는 기존 동작을 유지한다. 메뉴는 noindex·sitemap 제외로 전환하되 유효 URL의 정적 HTML과 기존 404 계약을 유지한다.

**Tech Stack:** Node.js 22, pnpm, Vite PWA/Workbox, Vitest, React.

**Spec:** docs/architecture/seo.md, RestaurantDetailPage.spec.md, RestaurantMenuDetailPage.spec.md

## Tasks

- [x] 실제 생성 SW의 catch-all navigation 부재 회귀 테스트 RED → GREEN, navigateFallback 비활성화.
- [x] 리뷰 로딩·실패·서로 다른 응답에서 summary aggregateRating 유지 테스트 RED → GREEN.
- [x] 메뉴 build/runtime noindex 및 sitemap 제외 테스트 RED → GREEN, 기존 유효 URL/404 유지.
- [x] SEO 문서에 초기 범위·추후 메뉴 색인 기준·콘텐츠 변경 시 재빌드 운영 기준과 관련 spec 동기화.
- [x] verify-api-integration·관련 회귀·전체 pnpm verify·실제 빌드 산출물 검증·최종 별도 리뷰.

## Constraints

- 현재 SEO worktree만 수정한다. 원격 충돌 해결 후속 요청에 따라 기존 PR 브랜치로 commit/push한다. Draft 해제·별도 배포 실행·GitHub 답글·스레드 resolve는 포함하지 않는다.
- 인증 복원 정책은 최신 develop과 동일하게 유지한다.
- API·UI·HDS 동작은 기존 구조를 유지한다.

## Review Traceability

- [서비스워커 navigation fallback P1](https://github.com/TEAM-HASHI/HASHI-CLIENT/pull/139#discussion_r3835916241): `navigateFallback: null`, 실제 설정에서 생성한 SW의 catch-all 부재 회귀 테스트.
- [SEO 평점·리뷰 수 P1](https://github.com/TEAM-HASHI/HASHI-CLIENT/pull/139#discussion_r3836163795): summary 값만 JSON-LD에 사용. 리뷰 대기·실패·서로 다른 성공 집계값 회귀 테스트.
- [인증 복원 정책 분리 P2](https://github.com/TEAM-HASHI/HASHI-CLIENT/pull/139#issuecomment-5368735689): auth gate와 non-blocking 정책을 develop과 동일하게 유지. SEO 색인 여부와 별개로 적용.
- [초기 색인 범위와 운영 기준 P2](https://github.com/TEAM-HASHI/HASHI-CLIENT/pull/139#pullrequestreview-5000294022): 메뉴 noindex·sitemap 제외, 향후 허용 기준과 콘텐츠 변경 시 재빌드·배포 기준 문서화.

## Verification Results

- Node.js 22에서 `TURBO_ENV_MODE=loose VITEST_MAX_FORKS=2 VITEST_MIN_FORKS=1 VITEST_MAX_THREADS=2 VITEST_MIN_THREADS=1 pnpm verify`: PASS (exit0). 전체 포맷·린트·타입·테스트·빌드 성공.
- 클라이언트 234개 파일/1,517개 테스트, HDS 26개 파일/243개 테스트: 총 1,760개 PASS.
- SW·평점·메뉴 정책의 집중 테스트 70개 PASS, 추가 SeoProvider lifecycle 5개 PASS. 최종 전체 실행에서도 모두 통과.
- RED 확인: 실제 SW에 NavigationRoute 존재, 메뉴 runtime/build index 및 sitemap 포함, 리뷰 성공 응답으로 summary 평점 대체, 초기 noindex 메뉴 head 소실. 수정 후 GREEN.
- 중간 타입 검사에서 summary 선택 필드와 fixture description 누락을 발견해 수정했다. 미제공 평점은 기존 builder가 aggregateRating을 생략하도록 처리하며 리뷰 응답으로 대체하지 않는다.
- 실제 공개 API production build: 식당82·메뉴301·매거진22. sitemap은 389개에서 메뉴301개를 제외한88개 URL이며, 유효한 메뉴의 비색인 HTML301개는 유지한다.
- 산출물 검사 PASS: 88개 sitemap 페이지와 301개 메뉴 HTML의 canonical/robots/단일 h1/JSON-LD, 메뉴 sitemap 제외, 지도 개인정보 제외, SW NavigationRoute/createHandlerBoundToURL 부재와 precache 제외.
- `git diff --check`: PASS. 최종 별도 리뷰: 미해결 코드 이슈0건. 지적된 기존 문서3문장도 현재 정책으로 수정.

## Registered Verification

- `verify-implementation` 실행 대상: `verify-api-integration`.
- `verify-api-integration`: PASS, 미해결0건. 기존 summary 응답을 page에서 읽으며 endpoint·query key·mutation·cache 경계는 변경하지 않았다. 기존 부분 오류/탭/UI 상태는 전체 테스트로 확인했다. 테스트는 기존 API 모듈 mock을 사용하고 SW 테스트는 실제 설정과 임시 파일만 사용한다.
- `manage-skills`: 등록 검증 범위 유지. PWA/SEO build 구성은 API 검증 범위 밖인 기존 파이프라인이며 전용 실제 SW/산출물 회귀 테스트로 검증한다. 새 skill 등록이나 agent 문서 변경은 필요하지 않다.
- 문서 영향: SEO·라우팅 아키텍처, 식당/메뉴 페이지 spec 및 이 실행 기록을 갱신했다. API 계층·README·AGENTS·의존성 구조는 변경하지 않았다.

## Delivery State

- 구현 검증 당시 로컬 수정 상태로 유지했다. 이후 사용자가 원격 충돌 해결을 요청하여 리뷰 수정 커밋과 기존 develop 병합을 원격 PR 브랜치에 반영하는 후속 작업을 진행한다. PR Draft는 유지한다.
- GitHub 답글·리뷰 thread resolve·새 PR을 작성하지 않았다.

## 원격 충돌 해결 후속 작업

- GitHub PR #139는 기존 head `80000f3` 기준으로 CONFLICTING/DIRTY였다.
- `git fetch origin` 및 `git ls-remote`로 최신 develop `40b35307`과 SEO 원격 head를 확인했다. 로컬 merge commit `834f0d36`은 최신 develop을 이미 포함한다.
- 리뷰 후속 수정분을 추가 커밋하고 기존 SEO 브랜치로 정상 push한다. 강제 push와 PR Draft 해제는 하지 않는다.
- 검증된 코드와 커밋 훅 결과를 비교하고, pre-push `pnpm verify` 후 GitHub의 최신 head와 mergeable 상태를 확인한다.
- 이 후속 작업의 문서 영향은 이 실행 기록 갱신뿐이며 새로운 코드 변경은 없다.
