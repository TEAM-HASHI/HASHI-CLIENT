# App Structure

HASHI Client의 사용자 앱은 `apps/client`입니다. HASHI-91 범위에서는 API 확정 전 임시 관리자 콘솔을 `apps/admin`에 둡니다.
새 화면과 앱 내부 공유 코드는 각 앱의 현재 폴더 구조와 generator 기준을 우선합니다.

## Base Structure

```text
apps/client/src/
  app/       앱 실행 조립 코드
  pages/     라우트 또는 페이지 단위 화면
  features/  기능 단위 UI와 상태 로직
  shared/    client 앱 내부 공통 코드
  assets/    정적 asset

apps/admin/src/
  app/       관리자 앱 실행 조립 코드
  pages/     관리자 라우트 단위 화면
  shared/    admin 앱 내부 공통 코드와 실제 API boundary
```

앱 코드에서 import해 사용하는 로고와 이미지 asset은 `apps/client/src/shared/assets/`에 둡니다.

```text
shared/assets/
  logos/
    hashi-logo.svg
  images/
    empty.webp
    not-found-redesign.svg
```

`app/`은 앱을 실행하기 위해 조립하는 코드만 둡니다.

```text
app/
  providers/  전역 Provider 조립
  layout/     공통 라우트 레이아웃과 고정 영역 조립
  router/     라우터 설정
  App.tsx     앱 root component
  main.tsx    React entry point
```

페이지 스크롤은 `RootLayout`의 `[data-page-scroll]`이 담당하며, 고정 헤더·하단 바를 제외한 영역에서 동작합니다. 페이지 스크롤 조회·이동·이벤트 연결에는 `shared/utils/pageScroll.ts`를 사용합니다. 지도·컬렉션 등 자체 스크롤 영역은 별도로 유지합니다.

추가 상단 고정 영역은 고정된 동안 `data-page-scroll-top`으로 등록합니다. 스크롤바 스타일은 클라이언트 전역 CSS에서 관리하며, 가로 목록의 숨김 설정은 유지합니다.

`apps/admin`은 임시 관리자 콘솔입니다. 실제 관리자 레포가 분리되기 전까지 다음 기준을 따릅니다.

- package name은 `@hashi/admin`을 사용합니다.
- admin API type은 `apps/admin/src/shared/api/generated`에 생성하고 endpoint boundary에서 좁혀 사용합니다.
- OpenAPI에 없는 기능은 mock으로 채우지 않고 UI에서 지원하지 않는 상태로 명시합니다.
- 사용자 앱 인증과 관리자 인증을 섞지 않고 관리자 세션은 `apps/admin/src/shared/auth`에서 관리합니다.
- 관리자 전용 UI는 `apps/admin/src/shared/components`에서 시작하고, 제품 공통 primitive로 확정되기 전까지 `packages/hds-ui`로 승격하지 않습니다.
- HDS UI, HDS Icons, HDS Tokens는 workspace dependency로 재사용합니다.

## Page Structure

새 페이지는 `pnpm gen:page`를 우선 사용합니다.

```text
pages/{pageName}/
  {PageName}Page.tsx
  {PageName}.spec.md
  index.ts
```

저장처럼 여러 라우트가 화면 모듈을 각각 lazy import하는 경우에는 공용 `index.ts`를 두지 않습니다.

페이지가 커지면 page 폴더 안에서만 필요한 코드를 아래처럼 분리합니다.

```text
pages/{pageName}/
  {PageName}Page.tsx
  {PageName}.spec.md
  components/
  sections/
  hooks/
  utils/
  index.ts
```

- page component는 layout과 composition에 집중합니다.
- 페이지 내부에서만 쓰는 컴포넌트는 해당 page의 `components/`에 둡니다.
- 화면 구획은 `sections/`에 둡니다.
- 페이지 전용 hook이나 pure helper는 page-local `hooks/`, `utils/`에 둡니다.
- 여러 페이지에서 실제로 재사용될 때만 `features/` 또는 `shared/`로 승격합니다.
- 구현 기준 spec이 필요하면 page 폴더 안에 `{PageName}.spec.md`로 둡니다.

## Feature Structure

`features/`는 특정 기능 흐름이 여러 페이지나 섹션에서 반복될 때 사용합니다.

```text
features/{featureName}/
  components/
  hooks/
  utils/
  index.ts
```

- 한 페이지에만 묶인 코드는 `features/`로 먼저 빼지 않습니다.
- 기능 이름 없이 공통 UI처럼 보이는 코드는 `shared/components` 또는 `packages/hds-ui` 후보인지 먼저 판단합니다.
- 서버 통신, 권한, route, analytics에 강하게 묶이면 앱 내부에 둡니다.

### 컬렉션 기능 경계

- `features/collection`은 저장 화면·지도·식당 상세에서 함께 사용하는 컬렉션·식당 저장 요약 API, Query/Mutation, 인증 세션 보호, 공용 조회 모델, 저장/이동 대상 선택창과 커버를 소유합니다.
- `pages/saved`는 공용 컬렉션 API를 사용하는 목록·상세·생성·편집 화면과 페이지 전용 배치를 소유합니다. 기존 지도 컴포넌트를 조립하는 컬렉션 지도 화면과 전용 핀 adapter도 페이지 계층에 유지합니다.
- 공용 저장·이동 선택창은 `features/collection`에서 제공하며, 이 기능의 제품 코드는 `pages/**`를 import하지 않습니다.
- 지도와 상세의 저장 요약 캐시를 무효화할 때도 기존 key 값을 유지하며, 지도에서 공유하는 저장 요약 key factory는 `features/collection/queries/collectionQueryKeys.ts`를 사용합니다.

## Shared Structure

`shared/`는 `apps/client` 내부에서만 공유되는 코드입니다.

```text
shared/
  auth/        앱 공통 인메모리 인증 세션
  api/         HTTP client, API helper
  components/ 앱 내부 공통 UI
  constants/  route, config constant
  hooks/      앱 내부 공통 hook
  lib/        외부 라이브러리 조립 코드
  types/      앱 내부 공통 type
  utils/      순수 helper
```

- `shared/auth`는 access token과 `authenticated`, `onboarding`, `unauthenticated` 세션 상태만 관리하며 OAuth, route, UI를 알지 않습니다.
- `features/auth`는 Kakao OAuth, 인증 확인, 로그인 유도처럼 제품 인증 흐름을 관리하고 `shared/auth`, `shared/api`를 사용할 수 있습니다.
- `shared`는 상위 기능 레이어인 `features`를 import하지 않습니다. 이 방향은 ESLint에서 차단합니다.
- `shared/**/index.ts`는 같은 폴더의 public barrel export(`./*`)만 허용하며, 상위 폴더를 경유해 `features`를 참조하는 상대 경로는 ESLint에서 차단합니다.

여러 workspace에서 재사용해야 하는 코드는 바로 `shared/`에 남기지 않고 목적에 따라 이동합니다.

- UI primitive: `packages/hds-ui`
- Icon component: `packages/hds-icons`
- TypeScript config: `configs/tsconfig`

## Spec Co-Location

spec template은 [Spec Templates](../workflows/spec-templates/README.md)를 사용합니다.
작성 완료된 실제 spec은 구현 대상과 같은 폴더에 `*.spec.md`로 둡니다.

```text
apps/client/src/pages/login/
  LoginPage.tsx
  LoginPage.spec.md

apps/client/src/shared/components/userCard/
  UserCard.tsx
  UserCard.spec.md

apps/client/src/shared/hooks/
  useAuth.ts
  useAuth.spec.md

packages/hds-ui/src/components/button/
  Button.tsx
  Button.spec.md
```

모든 파일에 spec을 강제하지 않습니다.
page 단위 구현, form/data fetching/mutation 흐름, HDS component, 여러 화면에서 재사용되는 shared component와 hook처럼 구현 기준이 오래 유지되어야 하는 경우에 작성합니다.

## Placement Rules

- 앱 실행 조립 코드는 각 앱의 `src/app`에 둡니다.
- route pattern은 각 앱의 `src/app/router/path.ts`에 두고, 여러 호출부에서 재사용하는 URL 생성 helper는 `src/app/router/routePaths.ts`에서 관리합니다.
- 앱 내부 공통 컴포넌트는 각 앱의 `src/shared/components`에 둡니다.
- 정해진 크기의 목록 이미지는 HDS `Thumbnail`을 사용하고, 임의 크기 이미지의 fallback은 HDS `ImageFallback`을 사용합니다.
  - `Thumbnail`은 이미지 로드 실패 처리와 fallback 전환을 함께 담당합니다.
  - `ImageFallback`의 내부 Hashi 마크 크기는 `markSize`로 조정합니다.
  - 각 화면에서 별도 회색 박스나 임시 placeholder를 직접 만들지 않습니다.
- 새 shared component scaffold는 `pnpm gen:component`를 우선 사용합니다.
- 새 shared hook scaffold는 `pnpm gen:hook`을 우선 사용합니다.
- 제품 의미가 없는 UI primitive만 `packages/hds-ui`로 승격합니다.
- UI 아이콘과 앱 전용 그래픽의 위치는 [아이콘 배치 기준](./design-system-icons.md#placement-criteria)을 따릅니다.
- 구조 변경만을 위해 관련 없는 기존 파일을 이동하지 않습니다.

## Routing Rules

- 라우터 설정은 `apps/client/src/app/router`에서 관리합니다.
- route path는 문자열을 흩뿌리지 않고 상수화를 검토합니다.
- 동적 route URL은 수동 문자열 치환 대신 React Router의 `generatePath`를 사용하고, path parameter는 사전 인코딩하지 않은 원본 값을 전달합니다.
- URL params와 search params는 사용하는 위치에서 명시적으로 읽고 검증합니다.
- 첫 진입 화면은 단순성을 우선하고, lazy loading은 실제 번들/사용성 이슈가 있을 때 도입합니다.
- 페이지별 접근 권한과 redirect 정책은 [Routing And Access Policy](./routing-and-access-policy.md)를 따릅니다.
