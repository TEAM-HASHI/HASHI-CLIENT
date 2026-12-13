# Data Layer

HASHI 앱의 데이터 레이어는 앱 내부에서 먼저 조립하고, 실제 재사용 근거가 생긴 뒤 공통 패키지로 승격합니다.

컬렉션은 저장 화면·지도·식당 상세의 실제 재사용에 따라 `apps/client/src/features/collection`이 공용 endpoint·Query·Mutation·세션 보호를 소유합니다. 페이지별 화면 조립과 지도 전용 핀 adapter는 `pages/saved`에 유지합니다. 생성된 OpenAPI 타입과 공통 request의 소유권, API 계약 및 기존 query key 값은 바꾸지 않습니다.

## Current State

현재 `apps/client`에는 다음 데이터 레이어가 설정되어 있습니다.

- HTTP client: `ky`
- 서버 상태: `TanStack Query`
- API base URL: `VITE_API_BASE_URL`
- OpenAPI type generation: `openapi-typescript`
- 공통 request helper: `apps/client/src/shared/api`
- 인메모리 인증 세션: `apps/client/src/shared/auth/authSession.ts`
- token 재발급 endpoint: `apps/client/src/shared/api/requestTokenReissue.ts`
- API error model: `ApiError`와 `HttpStatusError`가 HTTP status를 보존
- generated API type output: `apps/client/src/shared/api/generated/openapi.ts`
- Query provider/client: `apps/client/src/app/providers/QueryProvider.tsx`, `apps/client/src/shared/lib/queryClient.ts`

`apps/admin`은 client app과 분리된 admin/user OpenAPI 타입을 사용합니다.

- HTTP client: `ky`
- 서버 상태: `TanStack Query`
- API base URL: `VITE_ADMIN_API_BASE_URL`, fallback `VITE_API_BASE_URL`
- 공통 request helper: `apps/admin/src/shared/api`
- admin write generated output: `apps/admin/src/shared/api/generated/openapi.ts`
- public read/upload generated output: `apps/admin/src/shared/api/generated/user-openapi.ts`
- Query provider/client: `apps/admin/src/app/providers/QueryProvider.tsx`, `apps/admin/src/shared/lib/queryClient.ts`
- admin 인증은 response `Authorization` header의 bearer token과 credential cookie를 함께 사용합니다.
- 보호 API가 `401`을 반환하면 user OpenAPI의 `POST /api/v1/auth/reissue`로 access token을 한 번 재발급하고 원 요청을 한 번 재시도합니다. 동시 `401`은 하나의 재발급 요청을 공유하며, 실패하면 재발급을 시작한 동일 session만 지우고 admin query cache도 함께 비웁니다.
- 예약 query와 모든 admin mutation은 실제 endpoint를 사용합니다. 식당·매거진 공개 목록과 수정 prefill은 user API를 사용하며 전체 관리자 재고로 표현하지 않습니다.

새 dependency를 추가하거나 버전을 바꾸는 경우 `docs/conventions/package-management.md`를 따릅니다.

## Lighthouse CI Runtime

일반 GitHub Actions CI의 Build job은 repository variable `VITE_API_BASE_URL`을 `pnpm build`에 주입해 build-time SEO 수집을 실행합니다. Lighthouse는 별도 로컬 build가 아니라 PR의 Vercel Preview 배포 URL을 측정합니다. 이 Preview build의 Client runtime 및 build-time SEO API 주소는 GitHub Actions Variable이 아니라 Vercel Preview Environment의 `VITE_API_BASE_URL`에서 주입됩니다.

- Preview에는 production이 아닌 개발 또는 staging API의 HTTP(S) 절대 URL을 등록합니다.
- API 서버 CORS allowlist는 HASHI Client의 Vercel Preview origin을 허용해야 합니다.
- Lighthouse가 기록한 모든 LHR에서 `GET /api/v1/magazines/banners`와 `GET /api/v1/restaurants?type=sns-hot&size=5`의 HTTP 2xx를 확인합니다.
- Preview URL 불일치, runtime error, 브라우저 CORS 오류, 필수 API 누락·non-2xx는 측정 신뢰성 오류로 workflow를 실패시킵니다.
- Lighthouse category 점수 미달은 API 연결 실패와 구분해 warning으로만 기록합니다.
- Vercel Preview의 자동 `X-Robots-Tag: noindex`가 SEO 점수에 포함되므로 이 결과를 production SEO 색인 가능 여부의 최종 검증으로 사용하지 않습니다.

## Build-time SEO API Boundary

`apps/client/seo`는 production build에서만 실행되는 공개 조회 API 경계입니다. 브라우저 runtime의 `ky`, TanStack Query cache, 인증 상태를 사용하지 않고 native `fetch`와 generated OpenAPI component type으로 식당·메뉴·매거진 inventory를 수집합니다.

전체 색인 정책, 정적 HTML 생성과 browser head 동기화 설계는 `docs/architecture/seo.md`를 따릅니다.

- `VITE_API_BASE_URL`만 사용하며 인증 credential이나 사용자 데이터를 요청하지 않습니다.
- 기존 `{ success, data, code, message }` 응답 봉투를 검증하고 `data`가 없는 성공 응답도 build 오류로 처리합니다.
- 응답 봉투를 통과한 뒤에도 endpoint별 목록 배열, `hasNext` boolean과 cursor 타입을 runtime에서 검증합니다. malformed success payload를 빈 마지막 페이지로 간주하지 않습니다.
- network, timeout, HTTP 5xx만 최초 요청 포함 최대 3회 시도하며 500ms, 1,000ms 간격으로 재시도합니다.
- HTTP 4xx와 malformed 응답은 재시도하지 않습니다.
- cursor는 끝까지 순차 순회하고 반복 cursor 또는 `hasNext: true`인데 `nextCursor`가 없는 응답은 build 오류로 처리합니다.
- 식당 상세 수집은 최대 4개 restaurant job만 동시에 실행합니다.
- query key, mutation, runtime cache synchronization을 만들지 않습니다. 기존 페이지 query의 ownership과 동작은 그대로 유지합니다.
- 홈·매거진 SEO 링크는 browser와 build 모두 현재 UI와 같은 `/magazines/{id}` 내부 상세 URL을 사용합니다. 외부 Instagram 주소를 SEO 탐색 링크로 직렬화하지 않습니다.

수집한 데이터는 정적 HTML, `sitemap.xml`, `robots.txt` 생성에만 사용하며 응답 봉투 전체를 산출물이나 로그에 직렬화하지 않습니다.

## Provider Boundary

서버 상태 Provider는 앱 실행 조립 코드에 둡니다.

```text
apps/client/src/app/providers/
apps/client/src/shared/lib/queryClient.ts
apps/admin/src/app/providers/
apps/admin/src/shared/lib/queryClient.ts
```

- `QueryClient`는 앱 단위로 생성합니다.
- 전역 기본 옵션은 앱 전체 UX로 확정된 값만 둡니다.
- page/feature별 stale time, retry, enabled, suspense 여부는 호출부 가까이에서 판단합니다.
- error boundary와 suspense fallback은 route/page UX와 충돌하지 않는지 확인합니다.

## HTTP Client Boundary

HTTP client와 response envelope 처리는 앱 내부 shared 영역에서 관리합니다.

```text
apps/client/src/shared/api/
apps/admin/src/shared/api/
```

- base URL, timeout, retry, header, 인증 토큰 주입 지점은 한 곳에서 조립합니다.
- client access token은 `apps/client/src/shared/auth/authSession.ts`의 메모리 상태에서 조회하고, 로컬 개발의 일반 API 요청에서만 `VITE_DEV_USER_ACCESS_TOKEN`을 fallback으로 사용할 수 있습니다. 인증 endpoint와 앱 시작 시 세션 복원에는 개발용 토큰을 사용하지 않습니다.
- `requestTokenReissue`는 공통 request의 인증 복구에 필요한 기반 endpoint로 `apps/client/src/shared/api`가 소유합니다.
- 공통 request는 인증 필요 오류에서 token 재발급을 한 번 수행하고 원 요청을 한 번 재시도합니다. 앱 시작 시 복원과 동시 인증 오류는 동일 세션의 재발급 요청을 공유합니다. 재발급이 401로 실패할 때만 해당 세션을 초기화하고, 네트워크·5xx 오류에서는 세션을 유지합니다.
- 식당 리뷰 목록, 사진 목록, 리뷰 사진 상세의 공개 조회 API는 토큰이 만료돼도 비회원 결과를 반환할 수 있습니다. 이 조회는 `refreshExpiringToken`을 켜서 로그인 세션의 JWT 만료까지 30초 이하이면 요청 전에 재발급합니다. 갱신에 실패하거나 세션이 바뀌면 기존 조회를 보내지 않습니다.
- 재발급 실패로 만료된 요청 오류는 `checkIsCurrentSessionExpiredError`로 구분합니다. 같은 재발급을 기다린 요청들도 만료 결과를 공유하며, 이후 직접 로그아웃·새 로그인이 발생하면 이전 만료 표시는 무효화됩니다. 화면은 이 구분과 자신의 요청 수명을 함께 확인해 로그인 안내 여부를 결정합니다.
- 브라우저가 BFCache에서 이전 문서를 복원하면(`pageshow.persisted`) 화면을 재마운트하거나 새로고침하지 않고 쿠키 기반 인증을 재확인합니다. 일반 SPA 뒤로가기에는 추가 요청을 하지 않으며, 같은 세션의 중복 확인 요청은 공유합니다. 확인 중 새 로그인·로그아웃·토큰 갱신이 발생하면 이전 응답을 무시합니다.
- 로그인·가입·복원 시 사용자 ID를 메모리 세션에 기록합니다. BFCache 복원 결과가 기존 사용자와 다르거나 기존 사용자 ID를 확인할 수 없으면 새 세션 버전을 시작하고 비활성 Query와 Mutation 캐시를 제거합니다. 활성 Query는 이전 조회를 취소하고 초기화한 뒤 새 토큰으로 재조회해 표시 데이터도 갱신합니다. 화면은 재마운트하지 않으며, 같은 사용자의 재발급은 캐시와 세션 버전을 유지합니다.
- BFCache 재확인 중에는 입력 화면을 유지하며, 네트워크·5xx 오류도 화면을 제거하지 않고 공통 토스트로 안내합니다. 인증 만료는 비로그인으로 반영하고, 인증이 복구되면 기존 로그인 안내 바텀시트를 숨깁니다. 보호 페이지의 인증 만료 등 라우트 정책에 따른 이동은 별개입니다.
- Web Locks 지원 브라우저에서는 같은 출처의 탭들이 `hashi:user-token-reissue` 잠금으로 재발급 요청을 순차 실행합니다. 앞 요청의 응답 처리가 끝난 뒤 다음 요청이 갱신된 refresh 쿠키를 사용하며, 잠금 대기 중 세션이 변경된 요청은 전송하지 않습니다. 토큰을 저장소에 기록하거나 탭 간 전달하지 않습니다. Web Locks가 없는 환경에서는 기존 단일 탭 Promise 공유만 적용되며, 다른 출처·브라우저의 동시 재발급은 이 잠금의 보호 범위가 아닙니다.
- 앱 시작 시 refresh 쿠키로 access token을 복원하고 USER 권한을 확인합니다. refresh 인증이 없으면 가입용 쿠키의 ONBOARDING 세션을 확인합니다. 일시적 복원 실패는 오류 경계에서 재시도하며, 복원 중 완료된 새 로그인이나 로그아웃을 이전 응답으로 덮어쓰지 않습니다.
- 카카오 로그인·가입 완료는 `startAuthenticatedSession`으로 새 세션 버전을 시작합니다. 온보딩 세션 진입과 로그아웃도 버전을 변경하지만, 같은 세션의 access token 갱신은 `setAccessToken`으로 버전을 유지합니다. 콜백 응답은 현재 페이지와 세션 버전이 유지될 때만 반영합니다.
- endpoint 함수는 `request` 같은 low-level helper를 사용합니다.
- endpoint 함수는 React, TanStack Query, route, UI state를 알면 안 됩니다.
- `clearAuthSession('expired')`는 재발급 또는 인증 재확인 실패로 종료한 기존 로그인 세션 버전을 기록합니다. `wasAuthSessionExpired(version)`은 해당 종료 직후의 미인증 상태만 허용하므로, 늦은 응답 처리 시 직접 로그아웃이나 다른 세션 전환과 구분할 수 있습니다. 초기 비로그인과 권한 전환은 만료로 기록하지 않습니다.
- 인증, refresh, retry 정책은 실제 요구사항 없이 미리 복잡하게 만들지 않습니다.

## Error Handling Policy

`apps/client/src/shared/api`는 서버 response envelope와 HTTP 실패를 구분해
정규화합니다.

- `ApiError`는 유효한 서버 error envelope의 `code`, `message`, `errors`와 실제 HTTP status를 보존합니다.
- `HttpStatusError`는 proxy HTML 응답, 빈 응답, malformed body처럼 서버 error envelope가 없는 HTTP 실패의 status와 cause를 보존합니다.
- 외부 error code의 사용자 문구와 예상 status는 공통 error catalog에서 관리합니다.
- 실제 response status는 retry와 boundary 판단에 사용하며 catalog status로 덮어쓰지 않습니다.
- 미등록 code와 비JSON/malformed error body는 진단 정보를 보존하되, 사용자에게 임의의 서버 message를 직접 노출하지 않습니다.
- field-level error는 `ApiError.fieldErrors`와 문서화된 error code를 기준으로 page/form 가까이에서 매핑합니다.
- query는 5xx status error, network error, timeout만 최대 1회 retry합니다.
- blanket `throwOnError: true` 대신 status 기반 predicate를 사용해 5xx, network, timeout, 예상하지 못한 비-API 오류만 ErrorBoundary로 전달합니다.
- 예상 가능한 4xx query는 기본적으로 호출부의 local error state에 남깁니다.
- mutation은 retry하거나 render boundary로 throw하지 않고, 개별 `onError`가 없을 때 공통 toast를 fallback으로 사용합니다.
- mutation 오류는 공통 Sentry 필터를 거쳐 5xx status error, 405 integration error, 예상하지 못한 오류만 기록합니다.
- page/form이 field error, NotFound, Forbidden, conflict UX를 소유하면 query/mutation option에서 전역 기본값을 명시적으로 override합니다.
- ErrorBoundary가 소비한 오류는 공통 Sentry 필터를 거쳐 unknown/render error, 5xx status error, 405 integration error만 기록합니다.
- 인증 token refresh와 request replay는 error boundary가 아니라 `shared/api/request.ts`의 인증 복구 흐름이 소유하고, 인증 세션 상태 전이는 `shared/auth/authSession.ts`가 관리합니다.

route content용 `AsyncBoundary`는 `RootLayout`의 인증 복원 영역 안에서 `Outlet`과 페이지 조립을 감싸며,
retry 시 React error state와 TanStack Query error state를 함께 reset합니다. 또한
pathname 또는 search params가 변경되면 이전 route에서 잡힌 error state를
reset합니다. hash만 변경되는 경우에는 route data가 바뀌지 않으므로 reset하지
않습니다. 새 유효 푸시 delivery ID는 같은 pathname/search에서도 내부 route boundary를 reset합니다. HASHI-306의 `NativePushListener`는 route boundary의 형제로 유지해 페이지 오류 화면에서도 새 푸시로 이동할 수 있게 합니다. 인증 복원 자체의 오류는 바깥 boundary가 처리합니다. `AsyncBoundary`는 기본적으로 `AsyncErrorFallback`을 사용하고, route나
page에서 별도 error UX가 필요하면 `FallbackComponent`를 주입할 수 있습니다.

## API Integration Workflow

Swagger/OpenAPI 또는 API 스펙을 받아 퍼블리싱된 화면에 연결할 때는 다음 순서를 따릅니다.

OpenAPI 스키마에서 타입을 갱신할 때는 owning app별 script를 사용합니다.

```bash
pnpm gen:api-types
pnpm gen:admin-api-types
pnpm gen:admin-user-api-types
pnpm gen:admin-all-api-types
```

schema URL은 공개 문서에 직접 적지 않습니다. client는 `OPENAPI_SCHEMA_URL`, admin은 `ADMIN_OPENAPI_SCHEMA_URL`과 `USER_OPENAPI_SCHEMA_URL`을 owning app의 `.env.openapi.local` 또는 shell에 설정합니다. Swagger UI HTML URL은 입력으로 사용할 수 없습니다.

```bash
OPENAPI_SCHEMA_URL=http://localhost:8080/v3/api-docs pnpm gen:api-types
```

1. `api-spec-intake`로 endpoint와 UI 상태를 API Integration Map으로 정리합니다.
2. `api-integrator`로 endpoint, type, query key, query/mutation hook, cache synchronization을 구현합니다.
3. `verify-api-integration`으로 query key, query mode, cache synchronization, UI state, docs sync를 점검합니다.

상세 절차는 `docs/workflows/api-integration.md`와 `.agents/recipes/api-integration.md`를 따릅니다.

## Placement

페이지나 기능에 묶인 API 코드는 먼저 owning page 또는 feature 가까이에 둡니다.

```text
apps/client/src/pages/{pageName}/
  api/
  queries/
  mutations/
  hooks/
  types.ts

apps/client/src/features/{featureName}/
  api/
  queries/
  mutations/
  hooks/
  types.ts
```

여러 페이지에서 같은 서버 상태와 같은 public API가 실제로 공유될 때만 feature 또는 shared로 승격합니다.

```text
apps/client/src/features/{featureName}/
apps/client/src/shared/hooks/
```

`apps/client/src/shared/api`에는 low-level client, request, error 처리만 둡니다.
Admin console endpoint boundary는 `apps/admin/src/shared/api`에 두고 client generated type을 import하지 않습니다.

### Page-local vs Feature-local API

API 위치는 endpoint path만 보고 결정하지 않습니다. 실제 소유 화면, 재사용 범위,
query key/cache 책임, request/response adapter 성격을 함께 보고 결정합니다.

#### 위치별 역할

`pages/{page}/api`

- 특정 page의 진입, 제출, 화면 전용 adapter에 묶인 API를 둡니다.
- 다른 page에서 같은 서버 상태를 공유하지 않는 경우 page-local로 유지합니다.
- 예시:
  - `pages/profileNew/api/requestOnboarding.ts`
  - `pages/home/api/getHotSnsRestaurants.ts`
  - `pages/search/api/getSearchKeywordRecommendations.ts`

`features/{feature}/api`

- 여러 page에서 같은 public API, 같은 서버 상태, 같은 cache synchronization 기준을
  공유하는 API를 둡니다.
- 예시:
  - `features/restaurantList/api/getRestaurants.ts`
  - `features/magazine/api/getMagazineBanners.ts`
  - `features/review/api/deleteReview.ts`

`shared/api`

- 도메인 endpoint가 아니라 앱 공통 API 인프라만 둡니다.
- HTTP client, request wrapper, response envelope, error model, generated OpenAPI
  type이 여기에 해당합니다.
- 예시:
  - `shared/api/request.ts`
  - `shared/api/apiError.ts`
  - `shared/api/generated/openapi.ts`

page-local API는 나쁜 구조가 아닙니다. 한 화면에서만 쓰는 API를 미리 feature로
올리면 feature가 page 전용 흐름을 알게 되어 경계가 흐려질 수 있습니다. 반대로
같은 API와 query key를 여러 page가 각자 page-local로 만들면 cache key,
invalidation, error 처리 기준이 갈라질 수 있습니다.

### Placement Decision Checklist

새 endpoint 함수, query, mutation을 추가하거나 기존 위치를 바꿀 때는 아래 순서로
판단합니다.

1. 이 API가 현재 한 page에서만 사용되는지 확인합니다.
2. 다른 page가 같은 서버 상태와 같은 cache key를 공유하는지 확인합니다.
3. request body나 response mapping이 특정 page draft/view model에 강하게 묶여 있는지 확인합니다.
4. mutation 성공 후 invalidate해야 하는 query key가 feature 전반에 걸쳐 있는지 확인합니다.
5. 재사용 근거가 명확하면 feature로 두고, 근거가 아직 없으면 page-local에서 시작합니다.
6. shared에는 endpoint 함수를 두지 않고 low-level API 인프라만 둡니다.

### Promotion Rule

page-local API를 feature로 승격할 때는 필수 조건과 승격 신호를 나누어
판단합니다.

필수 조건:

- page 전용 draft, view model, route state, form state 의존성을 제거해도 API
  함수의 의미와 request/response 계약이 유지됩니다.
- feature로 이동한 뒤에도 특정 page의 제출 흐름이나 화면 adapter를 알지
  않습니다.

승격 신호:

- 같은 endpoint 함수가 둘 이상의 page에서 필요해졌습니다.
- 같은 query key factory를 여러 page가 공유해야 합니다.
- mutation 성공 후 여러 page의 같은 도메인 cache를 일관되게 갱신해야 합니다.
- feature 내부 component, hook, query가 같은 API 타입을 공통 계약으로 사용합니다.

필수 조건을 만족하고 승격 신호가 명확할 때 feature로 승격합니다. 승격 신호가
있어도 page 전용 의존성이 남아 있으면 page-local adapter를 유지하고, 공통
endpoint나 query key만 feature로 분리할 수 있는지 검토합니다. 애매한 경우에는
page-local에서 시작하고, page spec이나 PR에 "다른 page에서 재사용되면 feature로
승격" 조건을 남깁니다.

현재 코드 기준 예시는 다음과 같습니다.

- `pages/home/api/getHotSnsRestaurants.ts`는 `getRestaurants`를 홈 전용
  `type=sns-hot`, `size=5` 조건으로 감싼 adapter이므로 page-local에 둡니다.
- `pages/magazines/api/getMagazines.ts`는 매거진 목록 page 전용 cursor list이므로
  같은 목록 계약을 다른 page가 사용하기 전까지 page-local에 둡니다.
- `features/magazine/api/getMagazineBanners.ts`는 Home과 Magazines가 공유하므로
  feature-local에 둡니다.
- `features/restaurantList/api/getRestaurants.ts`는 Search, HashiPick,
  PopularRestaurants, Home adapter에서 공유하므로 feature-local에 둡니다.
- `pages/reservationRequest/api/createReservation.ts`는 `ReservationRequestDraft`에
  강하게 의존하는 제출 adapter이므로 page-local에 둡니다.
- 리뷰 관련 `getMyReviews`, `getMyReviewDetail`은 삭제/수정/작성 후 같은
  `myReviewQueryKeys` cache synchronization 기준을 공유하므로 `features/review`에
  둡니다. `reviewNew`의 작성 context query와 제출 adapter는 page-local에 둡니다. context endpoint와 key는 소식 알림의 현재 리뷰 가능 여부·목적지 캐시 갱신에도 사용하므로 `features/review/api/getReviewContext.ts`, `features/review/queries/reviewContextQueryKeys.ts`에서 공유합니다. 작성·수정 화면이 함께 쓰는 리뷰 이미지 업로드는
  `features/review/api`에 둡니다.

## 공지 조회와 읽음 기록

`features/notice`는 기존 공지 목록·상세와 알림의 서비스 공지가 공유하는 API·세션별 query·읽음 동기화를 소유한다. 공지 목록에는 회원별 `read`가 포함되므로 query key에 인증 session version을 포함한다.

공지 상세 GET은 회원 조회 시 서버 읽음을 기록하는 계약이다. 목록에서 상세를 선조회하지 않으며, 캐시가 있어도 실제 상세 진입 시 재조회한다. 새 네트워크 조회가 성공한 현재 회원 세션에서만 공지 목록의 읽음을 갱신하고 목록을 stale 처리한다. 별도 읽음 mutation을 만들지 않으며 공지 읽음은 소식 알림의 홈 빨간 점에 영향을 주지 않는다.

## Query Key Rules

- query key factory는 같은 도메인 안에서 named export로 관리합니다.
- 호출부에서 문자열 key나 inline array key를 직접 만들지 않습니다.
- query key에는 API 응답을 바꾸는 인자를 모두 포함합니다.
- list, detail, infinite list key prefix를 분리합니다.
- `useQuery`와 `useInfiniteQuery`는 같은 key를 공유하지 않습니다.
- key 구조를 바꿀 때는 영향을 받는 invalidate, prefetch, cache access 호출부를 함께 확인합니다.

예시:

```ts
export const restaurantQueryKeys = {
  all: ['restaurants'] as const,
  lists: () => [...restaurantQueryKeys.all, 'list'] as const,
  list: (params: RestaurantListParams) =>
    [...restaurantQueryKeys.lists(), params] as const,
  infiniteLists: () => [...restaurantQueryKeys.all, 'infiniteList'] as const,
  infiniteList: (params: RestaurantListParams) =>
    [...restaurantQueryKeys.infiniteLists(), params] as const,
  details: () => [...restaurantQueryKeys.all, 'detail'] as const,
  detail: (restaurantId: string) =>
    [...restaurantQueryKeys.details(), restaurantId] as const,
}
```

## Query Mode Rules

페이지 진입에 필수인 데이터는 `useSuspenseQuery`를 우선 검토합니다.

다음 경우에는 `useQuery`를 사용합니다.

- `enabled` 조건이 필요합니다.
- 검색어, 필터, 탭, form state가 fetch 여부를 결정합니다.
- 이전 데이터나 placeholder data를 유지해야 합니다.
- 화면 일부만 loading/error 상태를 가져야 합니다.
- 수동 refetch가 interaction의 일부입니다.
- 한 컴포넌트에 독립 query가 여러 개 있어 suspense waterfall 위험이 있습니다.

무한 리스트는 `useInfiniteQuery`를 기본으로 사용합니다.
첫 페이지가 page-entry required data이고 route-level fallback이 맞는 경우에만 `useSuspenseInfiniteQuery`를 검토합니다.

## Mutation Rules

- mutation endpoint 함수는 서버 write만 수행합니다.
- mutation hook은 `useQueryClient`로 성공 후 cache synchronization을 명시합니다.
- mutation이 완전한 최신 객체를 반환하고 같은 상세 화면에 즉시 반영해야 하면 `setQueryData`를 사용합니다.
- 저장 후 다른 화면으로 이동하거나, 응답이 일부 필드만 반환하거나, 목록 순서·개수·집계처럼 서버 계산 결과가 바뀌면 `invalidateQueries`를 사용합니다.
- 상세 즉시 반영과 목록 갱신이 모두 필요하면 상세 `setQueryData`와 목록 prefix invalidation을 함께 사용합니다.
- route가 바뀌어도 cache는 유지됩니다. 이동 후 최신 조회는 remount 자체가 아니라 invalidation으로 query가 stale해졌기 때문에 발생합니다.
- detail key가 하위 resource key의 prefix일 때 상세만 invalidation하려면 `exact: true`를 사용합니다.
- cache 접근은 query key factory로만 수행하며, 일반적인 mutation 성공 처리에 `resetQueries`나 `removeQueries`를 사용하지 않습니다.
- optimistic update는 API 스펙이나 제품 요구사항이 명시할 때만 추가합니다.
- field-level error는 문서화된 error code나 response field를 기준으로 매핑합니다.

## UI State Rules

API 연동은 기존 퍼블리싱 UI의 상태를 빠뜨리지 않고 연결해야 합니다.

- initial loading
- background fetching
- empty
- error and retry
- disabled while pending
- success close, navigate, or refresh

page spec이 있는 경우 `Data Dependencies`와 `Verification` 섹션을 실제 구현과 맞춥니다.

## Promotion Rule

데이터 레이어 코드를 `packages/*`로 옮기는 것은 마지막 선택입니다.

- 한 앱에서만 쓰면 해당 앱 내부에 둡니다.
- `packages/hds-ui`는 API, query, mutation, route, tracking, product copy, domain data를 알면 안 됩니다.
- `packages/hds-icons`는 데이터 레이어와 무관해야 합니다.
- 여러 앱이나 패키지가 같은 API helper를 요구하게 되면 별도 shared package 도입을 검토합니다.

## 소식 알림과 홈 미읽음

features/notification은 회원 소식 목록·미읽음 조회·개별 읽음 API와 notificationQueryKeys를 소유한다. Home과 Notifications가 동일한 미읽음/읽음 무효화 계약을 공유하므로 feature에 둔다. DTO는 generated OpenAPI에서 좁히고 nullable cursor/targetId를 보완한다.

목록 GET은 읽음을 바꾸지 않는다. 선택한 안 읽은 항목의 POST 성공 후 해당 세션의 이전 목록/미읽음 GET을 취소하고 행을 갱신하며, 목록을 stale 처리하고 미읽음 여부를 서버에서 다시 조회한다. 목록은 부분 데이터이므로 읽은 행 수로 전체 hasUnread를 계산하지 않는다. 비회원 query는 disabled이고, 세션 전환 후 이전 응답/선택이 새 캐시·화면 이동에 영향을 주지 않는다. 서버 읽음은 history 저장소에 기록하지 않는다.

목록 선택에서 읽음 저장의 5xx·네트워크·timeout은 미읽음을 유지하고 안내한 뒤 목적지 확인·이동을 계속한다. 개인 푸시 선택은 같은 hook의 명시적인 push 모드로 처리하며 이러한 실패 시 목적지 조회와 ACK 없이 재시도 화면을 유지한다. 읽음 저장의 4xx는 기존 인증·권한·삭제 처리를 유지하고 이동을 중단한다. 일시 오류를 읽음 성공으로 캐시에 반영하지 않는다.

목적지 판단에 필요한 예약 상세/리뷰 context는 선택 시 새로 조회한다. 현재 대상 상태를 알림 행마다 선조회하거나 발송 당시 본문에서 역으로 추정하지 않는다. 소식 표시 모델과 페이지 수/스크롤 복원은 pages/notifications에 유지한다.

소식 선택 시 새로 조회한 대상 응답은 이동할 화면의 같은 query cache에 전달한다. 현재 인증 세션과 선택 entry가 유지되는 동안 해당 목적지의 이전 GET을 취소한 뒤 저장하며, 늦은 이전 응답이 최신 판단을 되돌리지 않도록 한다. review context key 값은 기존 reviewNew prefix를 유지한다.

## 최근 본 식당 계정 이력

`features/recentRestaurants`가 검색·마이에서 공유하는 계정 이력 endpoint·세션별 Query·삭제 및 로그인 병합을 소유한다. 비회원 기기 이력 저장소는 기존 모듈을 유지하며, 인증 시 병합 성공 이후 전송한 기록만 제거한다. 저장·컬렉션 mutation은 최근 이력의 저장 상태·수를 함께 무효화한다.
