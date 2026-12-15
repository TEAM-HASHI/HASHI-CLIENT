# PR Checklist

PR을 열기 전 변경 범위, Jira 연결, 검증 결과를 명확히 남깁니다.

## Before PR

- Jira 이슈가 `HASHI-*` 형식인지 확인합니다.
- 브랜치 이름이 `type/HASHI-번호-작업-요약` 형식인지 확인합니다.
- 커밋 메시지가 소문자 type과 scope 없는 `type: HASHI-번호 작업 내용` 형식인지 확인합니다.
- PR 제목이 `Type(scope): HASHI-번호 작업 내용` 형식인지 확인합니다. Type은 첫 글자만 대문자이며, scope는 `client`, `admin`, `hds-ui`, `root` 등 [Git Convention](../conventions/git.md)의 변경 대상 기준을 따릅니다.
- PR 대상 브랜치가 `develop`인지 확인합니다.
- 변경 범위가 하나의 Jira 이슈에 설명 가능한지 확인합니다.
- unrelated 변경이 섞이지 않았는지 `git status`와 diff를 확인합니다.
- dependency 변경이 있으면 `package.json`, workspace `package.json`, `pnpm-lock.yaml` 변경을 함께 확인합니다.
- 구현 기준 spec이 필요한 작업이면 [Spec Writing](./spec-writing.md)에 따라 `*.spec.md`를 작성하거나 갱신합니다.
- `apps/client/**` 코드 변경은 [Client Testing Policy](./testing.md)에 따라 `Test Required`와 `Test Optional`을 구분합니다. `Test Required`는 자동 테스트를 준비하고, 테스트를 생략할 때는 생략 사유와 수동 확인 근거를 함께 준비합니다.
- 문서 영향이 있는 변경이면 `README.md`, `AGENTS.md`, `docs/` 문서 갱신 여부를 확인합니다.
- `apps/client/**` PR은 [Client Code Review Policy](./code-review.md)에 따라 작성자를 제외한 리뷰어 1명을 지정합니다.

## PR Body

`.github/pull_request_template.md`를 채웁니다.

```markdown
## 📌 요약

_작업 내용을 간단히 요약해주세요._

Jira: HASHI-

## 📚 작업 내용

- _해당 PR에 수행한 작업을 설명해주세요._

## 🔎 상세 설명

_구현 방식, 설계 의도, 사용 예시 등 리뷰 전에 알아야 할 맥락을 작성해주세요._

## 💭 고민한 부분

### 고민한 문제

-

### 고려한 선택지

-

### 최종 선택과 이유

-

### 남은 고민

-

## ✅ 검증

<!-- 해당 없는 항목은 삭제하거나 "해당 없음"으로 작성해주세요. -->

- [ ] 자동 테스트:
- [ ] 수동 확인:
- [ ] 테스트 생략 사유:

<!--
## 👀 리뷰어에게

_집중해서 확인해 줄 구조, 정책, 예외 케이스를 작성해주세요._
-->

<!--
## 📸 스크린샷

(기재 내용 없을 경우 섹션 삭제) 작업한 내용에 대한 스크린샷을 첨부해주세요.
-->
```

## 요약

요약에는 무엇을 바꿨는지 한두 문장으로 적습니다.

```markdown
## 📌 요약

로그인 페이지 UI와 입력 상태 처리를 구현했습니다.

Jira: HASHI-12
```

## 작업 내용

작업 내용에는 리뷰어가 diff를 보기 전에 변경 표면을 이해할 수 있게 적습니다.

```markdown
## 📚 작업 내용

- 로그인 페이지 scaffold 추가
- 이메일/비밀번호 입력 상태 처리
- 제출 버튼 disabled 조건 구성
- 주요 loading/error 상태 확인
```

## 고민한 부분과 검증

- `고민한 부분`은 구조·상태·API·UX 판단이 있었을 때 작성합니다. 단순 UI·copy 변경은 해당 섹션을 삭제할 수 있습니다.
- `검증`에는 자동 테스트, 수동 확인, 테스트 생략 사유 중 변경에 해당하는 항목만 남깁니다.
- `Test Required` 변경에서 자동 테스트를 생략했다면 생략 사유와 수동 확인 결과를 모두 남깁니다.
- `apps/client/**` 변경은 [Client Testing Policy](./testing.md)를 따릅니다.

## 리뷰어에게

리뷰어가 집중해서 봐야 할 부분이 있으면 주석을 해제하고 작성합니다.

```markdown
## 👀 리뷰어에게

- 폼 검증 문구는 임시 copy입니다. UX 문구 확정 후 별도 티켓에서 조정할 예정입니다.
```

## 스크린샷

UI 변경이 있으면 screenshot을 첨부합니다.
문서, 설정, generator처럼 화면 변경이 없는 경우 섹션을 삭제합니다.

## Verification Examples

문서 변경:

```text
- [x] pnpm exec prettier README.md AGENTS.md docs/**/*.md .agents/skills/*/SKILL.md --check
- [x] git diff --check
```

앱/패키지 변경:

```text
- [x] pnpm format:check
- [x] pnpm lint
- [x] pnpm typecheck
- [x] pnpm build
```

dependency 변경:

```text
- [x] pnpm install --frozen-lockfile
- [x] pnpm lint
- [x] pnpm typecheck
- [x] pnpm build
```

UI 변경:

```text
- [x] pnpm lint
- [x] pnpm typecheck
- [x] pnpm build
- [x] 주요 viewport에서 수동 확인
- [x] screenshot 첨부
```

## GitHub Actions Roles

- `ci.yml`: `Quality & Build`와 `Client, HDS & Mobile Tests`를 병렬 실행하는 코드 품질 gate입니다.
  - `Quality & Build`는 format, lint, typecheck, build 순서로 실행합니다.
  - lint, typecheck, build는 변경된 workspace와 영향을 받는 workspace만 `--affected`로 검증합니다.
  - CI, ESLint, package, lockfile, workspace, Turbo 설정처럼 전체 프로젝트에 영향을 줄 수 있는 파일이 변경되거나 비교할 commit을 찾지 못하면 전체 검증으로 fallback합니다.
  - `Client, HDS & Mobile Tests`는 client·mobile 코드, 공통 package/config, package/workspace/Turbo 설정 또는 CI workflow·범위 감지 스크립트 변경에서 `pnpm test`를 실행합니다. 이 범위에 영향을 주지 않는 문서나 admin-only 변경에서는 test를 생략합니다.
- `vercel-preview.yml`: client 빌드 결과에 영향을 주는 경로가 변경된 경우에만 Preview 배포와 Preview 기반 Lighthouse 측정을 실행합니다.
  - `vercel deploy --prebuilt --archive=tgz`로 빌드 산출물을 압축해 업로드합니다. SEO HTML 등 개별 파일 수 증가에 따른 업로드 요청 한도 소모를 줄이며, 실제 배포 성공 여부는 원격 workflow에서 확인합니다.
  - 모든 PR과 `develop` Preview가 `https://hashi-client-qa-gyeongbinmins-projects.vercel.app`과 `https://mobile-qa.hashi.kr`을 공유합니다. 배포 job을 직렬화하고 두 별칭을 동일한 배포 URL에 연결합니다. PR별 화면을 동시에 유지하는 주소가 아닙니다. 새 실행은 대기 중인 workflow/job을 대체할 수 있지만 진행 중인 실행을 취소하지 않습니다.
  - 새 모바일 별칭의 Vercel 도메인과 DNS를 먼저 설정해야 합니다. 별칭 조회가 실패하거나 기존 별칭이 준비된 client Preview를 가리키지 않으면 두 별칭 모두 변경하지 않습니다. 별칭이 없다고 확인된 경우에는 처음 연결할 수 있습니다. 모바일 별칭을 먼저 바꾸고, CLI 종료 코드와 관계없이 두 QA 별칭이 새 배포 ID를 가리킨다고 확인한 뒤에만 배포 결과를 게시합니다. 확인에 실패하면 갱신을 시도한 별칭 중 새 배포를 가리키는 것으로 확인된 별칭만 이전 배포로 되돌리거나, 이전에 없었다면 제거합니다. 복구 결과를 다시 확인하고 실패를 워크플로우 오류로 표시합니다. PR 댓글의 고유 배포 링크는 해당 PR 빌드 확인용입니다. production/admin 별칭은 변경하지 않습니다.
  - 모바일 별칭 연결에 실패하면 같은 워크플로우의 웹 Preview와 Lighthouse도 통과하지 않습니다. Preview 담당자는 배포 로그에서 실패한 별칭과 복구 결과를 확인하고, 모바일 도메인의 Vercel 프로젝트 연결, DNS 및 인증서 상태를 점검한 뒤 다시 실행합니다.
  - Preview build의 `VITE_KAKAO_REDIRECT_URI`는 `https://hashi-client-qa-gyeongbinmins-projects.vercel.app/oauth/callback/kakao`로 지정합니다. Vercel에서 내려받은 Preview 환경 변수보다 빌드 프로세스 환경 변수를 우선 사용합니다. 로컬·production 설정은 변경하지 않습니다.
  - PR에서는 Preview 배포 후 Lighthouse가 배포 URL의 홈(`/`)을 모바일 환경에서 1회 측정합니다.
  - Preview URL 불일치, Lighthouse runtime error, 브라우저 CORS 오류, 홈 필수 API non-2xx는 측정 신뢰성 오류로 보고 workflow를 실패시킵니다.
  - Performance 80, Accessibility·Best Practices·SEO 90 기준은 모두 warning으로 처리하므로 점수 미달만으로 workflow를 실패시키지 않습니다.
  - 대표 결과의 category·metric·resource와 개선 audit 최대 3개는 기존 PR 코멘트에 갱신합니다.
  - 상세 HTML/JSON 리포트는 `lighthouse-reports` Artifact로 14일 보관합니다.
  - Vercel Preview의 자동 `X-Robots-Tag: noindex` header가 SEO 점수에 포함되므로 production SEO 최종 판정으로 사용하지 않습니다.
- `vercel-production.yml`: client production 배포만 담당합니다.
- `vercel-admin-preview.yml`: admin preview 배포만 담당합니다.
- `vercel-admin-production.yml`: admin production 배포만 담당합니다.
- `chromatic.yml`: HDS Storybook/Chromatic 검증만 담당하며, HDS 관련 경로가 바뀐 PR에서 실행됩니다.
- auto-label, auto-assign workflow는 PR 운영 자동화를 담당합니다.
- Slack workflow는 PR·리뷰·CI 실패·운영 배포 결과 알림과 수동 연결 테스트를 담당합니다. 설정과 알림 정책은 [Slack Notifications](./slack-notifications.md)를 참고합니다.

### Shared Preview 로그인 설정

- 개발 서버의 `KAKAO_REDIRECT_URI`와 Kakao Developers의 등록 Redirect URI를 Preview build와 **동일한 callback URL**로 설정해야 합니다. 서버의 callback 설정을 바꾸면 해당 서버를 공유하는 다른 클라이언트의 로그인에도 영향을 주므로 서버 담당자와 조율합니다. CORS 허용만으로 OAuth redirect 설정이 완료되지는 않습니다.
- 서버 CORS에는 고정 QA origin을 허용합니다. 기존 `^https://hashi-client-[a-z0-9]+-gyeongbinmins-projects\.vercel\.app$` 패턴에도 `qa` 주소가 포함되지만, 필요 이상으로 모든 `*.vercel.app`을 허용하지 않습니다.
- Google Maps 웹용 키의 웹사이트 제한에도 `https://hashi-client-qa-gyeongbinmins-projects.vercel.app/*`를 추가합니다.
- 로그인은 반드시 **고정 QA 주소에서 시작하고 같은 주소로 복귀**합니다. OAuth state와 지도 복원 데이터는 origin별 `sessionStorage`에 저장되므로, 고유 배포 주소에서 시작해 고정 주소로 돌아오는 로그인은 지원하지 않습니다. 고유 배포 주소를 강제로 고정 주소로 리다이렉트하지 않습니다. Lighthouse는 측정 대상 PR의 고유 배포 URL을 검증해야 하기 때문입니다.
- Vercel Deployment Protection이 활성화되어 있다면 QA 사용자의 접근 권한도 별도로 확인합니다. 별칭 연결은 보호 설정을 해제하지 않습니다.
- `pnpm test:preview-deployment`는 workflow 동시성 설정과 shell의 build 환경 변수, 최초 별칭 연결, 실패 및 복구를 Vercel CLI 대역으로 확인합니다. 실제 도메인 소유권, Vercel 권한, 서버 CORS, 카카오 로그인 성공은 **배포 후 고정 주소에서 별도 확인**합니다.

## Before Merge

- client 라우트를 추가하면 `vercel.json`과 SEO route policy도 등록하고 `vercelRouting.test.ts`의 전체 ROUTES 검사를 통과해야 합니다. 기준은 [SEO 변경 가이드](../architecture/seo.md#변경-가이드)를 따릅니다.

- 최소 1명 이상의 approve를 받습니다.
- `apps/client/**` PR은 [Client Code Review Policy](./code-review.md)에 따라 지정된 리뷰어 1명이 리뷰했는지 확인합니다.
- 필요한 경우 Jira 상태가 `QA` 또는 `CODE REVIEW`에 있는지 확인합니다.
- PR 병합 후 브랜치를 삭제합니다.

### 네이티브 스택 PR의 CI 미생성 확인

GitHub 네이티브 스택에 등록된 PR은 직접 부모 브랜치가 아닌 스택의 기준 브랜치(trunk)를 대상으로 CI와 branch filter를 평가한다. 예를 들어 `develop ← 공지 PR ← 소식 PR`에서는 소식 PR도 develop 기준으로 테스트 merge와 Preview를 생성한다. 일반적으로 부모 브랜치를 base로 지정한 PR과 네이티브 스택 등록 상태를 구분한다. [GitHub 공식 스택 동작](https://docs.github.com/en/pull-requests/reference/stacked-pull-requests)을 따른다.

새 커밋의 CI가 생성되지 않고 `mergeable: null` 또는 `mergeable_state: unknown`이면 PR의 `stack.base`와 테스트 merge ref의 부모 SHA를 확인한다. 직접 부모와 충돌이 없더라도 trunk와의 충돌을 `git merge-tree --write-tree <trunk> <head>`로 확인해야 한다. trunk 충돌을 해결하고 검증한 뒤 푸시하여 최신 head의 CI가 실제 생성·통과했는지 확인한다. 과거 커밋의 CI 재실행은 현재 커밋의 검증으로 간주하지 않는다.

상단 PR의 head가 trunk와 충돌 없이 병합되더라도 하단 PR에 충돌이 남아 있으면 GitHub가 `Downstack merge conflicts`로 상단 테스트 merge와 CI 생성을 중단할 수 있다. 스택 전체의 각 PR 상태를 확인하고, 하단부터 trunk 충돌을 해결한 다음 상단이 갱신된 하단 브랜치를 포함하도록 동기화한다. 최종적으로 각 하단 branch가 상단 head의 조상인지와 새 head의 원격 CI 생성을 함께 확인한다.
