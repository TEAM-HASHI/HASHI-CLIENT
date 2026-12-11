# SEO Architecture

이 문서는 HASHI Client의 SEO 전체 설계 방향과 운영 기준을 정의하는 현재 기준 문서입니다. SEO 동작을 변경할 때는 이 문서를 먼저 갱신하며, 실행별 작업 계획이나 검수 로그는 저장소에 포함하지 않습니다.

## 목표

HASHI는 React Router와 Vite를 사용하는 SPA입니다. 사용자 경험은 기존 클라이언트 앱으로 유지하면서, 검색엔진에는 JavaScript 실행 전에도 페이지의 핵심 정보와 실제 공개 URL을 전달합니다.

설계 목표는 다음과 같습니다.

- 검색엔진이 홈, 식당, 메뉴, 매거진 콘텐츠를 안정적으로 발견할 수 있게 합니다.
- canonical, robots, Open Graph, JSON-LD 규칙을 build와 browser에서 동일하게 유지합니다.
- 사용자와 검색로봇에 같은 HTML을 제공하며 user-agent 기반 동적 렌더링을 사용하지 않습니다.
- 잘못되거나 불완전한 API 데이터로 SEO 파일을 배포하지 않습니다.
- 인증·사용자 전용 화면을 SEO 정책과 접근 제어 양쪽에서 분리합니다.
- URL 수가 늘어나도 service worker와 초기 앱 번들 크기가 함께 증가하지 않게 합니다.

검색 순위와 색인 시점은 보장하지 않습니다. 사이트맵과 구조화 데이터는 검색엔진의 발견과 이해를 돕는 신호입니다.

## 핵심 원칙

1. **공개 데이터만 사용합니다.** SEO build는 인증이 필요 없는 식당·메뉴·매거진 API만 조회합니다.
2. **하나의 SEO page model을 사용합니다.** build-time HTML과 runtime head가 같은 builder 결과를 소비합니다.
3. **실제 URL만 색인합니다.** route pattern이 아니라 build 시점에 API에서 발견한 구체적인 ID URL을 생성합니다.
4. **불확실하면 색인하지 않습니다.** SPA 이동 중이거나 필수 데이터가 준비되지 않은 동적 페이지는 안전한 `noindex` 상태를 사용합니다.
5. **직접 접근의 검증된 head는 보존합니다.** 프리렌더 HTML의 metadata를 API loading이나 일시적인 오류가 빈 값으로 덮지 않습니다.
6. **robots는 접근 제어가 아닙니다.** 인증 guard와 API 권한 검사는 기존 정책을 그대로 적용합니다.
7. **배포 단위로 일관성을 보장합니다.** HTML, sitemap과 공개 URL inventory는 하나의 production build에서 함께 생성하고 검증합니다.

## 색인 정책

### 색인 대상

| 페이지      | URL                           | URL 생성 기준                | 구조화 데이터                |
| ----------- | ----------------------------- | ---------------------------- | ---------------------------- |
| 지도 대표   | `/map`                        | 고정 공개 탐색 안내 URL      | `CollectionPage`             |
| SNS 맛집    | `/restaurants/sns-hot`        | 공개 SNS 맛집 첫 조회 범위   | `ItemList`                   |
| 홈          | `/`                           | 고정 URL                     | `Organization`, `WebSite`    |
| 하시 PICK   | `/restaurants/hashi-pick`     | 고정 URL                     | `ItemList`                   |
| 인기 맛집   | `/restaurants/popular`        | 고정 URL                     | `ItemList`                   |
| 식당 상세   | `/restaurants/{restaurantId}` | 식당 목록 API의 양의 정수 ID | `Restaurant`                 |
| 매거진 목록 | `/magazines`                  | 고정 URL                     | `CollectionPage`, `ItemList` |

사이트맵에는 `/restaurants/:restaurantId` 같은 pattern을 넣지 않습니다. 예를 들어 식당 ID가 `123`, `456`이면 두 URL을 각각 생성합니다. 메뉴는 실제 식당 ID와 메뉴 ID 조합마다 비색인 정적 HTML을 생성하지만 sitemap에 넣지 않습니다.

### 비색인 대상

| 분류                  | 대표 URL                                                                                                                              | robots              | 링크 탐색 |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ------------------- | --------- |
| 메뉴 상세             | `/restaurants/{restaurantId}/menus/{menuId}`                                                                                          | `noindex, follow`   | 허용      |
| 검색·탐색·임시 화면   | `/search`, `/restaurants/today`, `/coming-soon`, `/magazines/{id}`, `/notices`, `/terms`                                              | `noindex, follow`   | 허용      |
| 인증·사용자 전용 화면 | `/mypage`, `/mypage/recent-restaurants`, `/saved`, `/notifications`, `/notification-settings`, `/friend-invite`, 예약·리뷰·OAuth 경로 | `noindex, nofollow` | 비권장    |
| 존재하지 않는 URL     | 임의 경로, build에 없는 식당·메뉴 ID                                                                                                  | `noindex, nofollow` | 비권장    |

`noindex`는 검색결과 제외 요청이고, `follow`는 문서 안의 링크를 검색로봇이 탐색할 수 있게 하는 지시입니다. 민감정보 보호는 이 지시가 아니라 인증과 권한 검사로 처리합니다.

## 전체 데이터 흐름

```mermaid
flowchart LR
  API["공개 백엔드 API"] --> CLIENT["build API client"]
  CLIENT --> VALIDATE["응답 구조 검증"]
  VALIDATE --> INVENTORY["공개 URL inventory 수집"]
  INVENTORY --> MODEL["공용 SEO page model 생성"]
  MODEL --> HTML["URL별 정적 HTML"]
  MODEL --> SITEMAP["sitemap.xml"]
  MODEL --> ROBOTS["robots.txt"]
  HTML --> DIST["Vite dist"]
  SITEMAP --> DIST
  ROBOTS --> DIST
  DIST --> VERCEL["Vercel 배포"]
  VERCEL --> BOT["검색로봇: JS 없이 metadata와 snapshot 확인"]
  VERCEL --> USER["사용자: React SPA 실행"]
  USER --> RUNTIME["PageSeo가 이동한 페이지의 head 동기화"]
```

production build는 브라우저 번들을 먼저 만들고, SEO plugin이 공개 API를 조회해 같은 `dist`에 HTML과 크롤링 파일을 추가합니다. 사용자는 배포된 정적 문서를 받은 뒤 기존 React 앱을 그대로 실행합니다.

## 모듈 책임

### `apps/client/src/shared/seo`

build와 browser가 공동 사용하는 순수 SEO 규칙입니다.

| 파일                        | 책임                                                                     |
| --------------------------- | ------------------------------------------------------------------------ |
| `types.ts`                  | canonical, metadata, JSON-LD, semantic snapshot을 포함한 page model 정의 |
| `pageBuilders.ts`           | 홈·목록·식당·메뉴·매거진·noindex·404 page model 생성                     |
| `serializeSeo.ts`           | JSON-LD를 script 문맥에 안전하게 직렬화                                  |
| `routePolicy.ts`            | SPA 이동 중 route별 안전한 fallback robots 정책 결정                     |
| `SeoProvider.tsx`           | 현재 route의 metadata 소유권과 교체 lifecycle 관리                       |
| `PageSeo.tsx`               | API 데이터가 준비된 페이지의 page model 등록                             |
| `SeoRegistrationContext.ts` | 페이지 등록 context와 registration 계약 정의                             |
| `seoHead.ts`                | 현재 page model을 browser head element로 반영                            |
| `mergeSeoMagazines.ts`      | build/runtime 매거진 병합 순서와 중복 제거 통일                          |
| `parseSeoPrice.ts`          | 비어 있거나 잘못된 가격을 구조화 데이터에서 제외                         |

이 계층은 파일을 쓰거나 API를 호출하지 않습니다. 입력 데이터를 SEO page model로 바꾸는 결정만 소유합니다.

### `apps/client/seo`

Node 환경의 production build 전용 파이프라인입니다.

| 파일                        | 책임                                               |
| --------------------------- | -------------------------------------------------- |
| `seoApiClient.ts`           | native `fetch`, timeout, retry와 응답 봉투 처리    |
| `validateSeoApiResponse.ts` | endpoint별 배열, cursor와 `hasNext` runtime 검증   |
| `collectSeoInventory.ts`    | 식당·메뉴·매거진 전체 pagination과 중복 제거       |
| `generateSeoArtifacts.ts`   | inventory를 page model과 출력 파일로 조립          |
| `renderSeoDocument.ts`      | Vite HTML template에 head와 semantic snapshot 삽입 |
| `renderSitemap.ts`          | 절대 canonical URL 기반 sitemap 생성 및 한도 검증  |
| `seoPrerenderPlugin.ts`     | Vite production build 후 SEO 생성기를 실행         |

이 계층은 browser의 `ky`, TanStack Query cache, 로그인 상태를 사용하지 않습니다. generated OpenAPI type은 컴파일 시 계약으로 활용하고, 외부 응답은 별도의 runtime validator로 다시 확인합니다.

## SEO Page Model

모든 페이지 유형은 다음 정보를 하나의 model로 표현합니다.

- 절대 canonical URL
- title과 description
- `index, follow`, `noindex, follow`, `noindex, nofollow` 중 하나의 robots 정책
- Open Graph와 Twitter metadata
- 페이지 유형별 JSON-LD 객체 목록
- JavaScript 없이 읽을 수 있는 heading, summary, image, fact와 내부 링크

canonical origin은 `https://www.hashi.kr`로 고정합니다. query string과 hash를 제거하고 홈을 제외한 path에 후행 slash를 사용하지 않습니다.

API에 없거나 화면에 표시하지 않는 사실을 구조화 데이터에 추가하지 않습니다. 평점·리뷰 수·가격·영업시간처럼 선택적인 데이터가 유효하지 않으면 해당 속성 자체를 생략합니다. 특히 가격이 없는 메뉴는 `0`으로 변환하지 않고 `Offer`를 만들지 않습니다.

## 정적 HTML과 Semantic Snapshot

정적 문서는 Vite가 생성한 JavaScript와 CSS 참조를 유지하면서 다음 내용을 추가합니다.

- title, description, robots와 canonical
- Open Graph와 Twitter metadata
- 안전하게 직렬화한 JSON-LD
- 하나의 `h1`
- 핵심 설명, 대표 이미지와 페이지 사실 정보
- 검색로봇과 사용자가 이동할 수 있는 실제 내부 링크

snapshot은 숨겨진 SEO 전용 콘텐츠가 아닙니다. 현재 화면의 첫 조회 범위에 있는 정보만 사용하고, React가 mount되면 기존 SPA 화면이 같은 URL을 이어받습니다.

생성 문서는 snapshot과 빈 `#root`를 같은 transition shell의 형제로 두고 동일한 grid 영역에 겹칩니다. React는 빈 `#root`에 SPA를 처음 commit하므로 snapshot DOM을 중간에 지우지 않습니다. `PrerenderSnapshotCleanup`은 `RootLayout`의 인증 gate 안에서 route content가 commit된 layout effect에서 snapshot만 제거해 `snapshot → 빈 화면 → SPA`가 아닌 `snapshot → SPA`로 전환합니다. JavaScript 실행이 실패하면 snapshot은 그대로 남습니다.

| 페이지              | snapshot 범위                                                                           |
| ------------------- | --------------------------------------------------------------------------------------- |
| 지도 대표           | 고정 도쿄 탐색 설명과 홈·검색 링크. 사용자 검색·좌표·선택 식당·컬렉션은 직렬화하지 않음 |
| SNS 맛집            | 홈과 같은 공개 SNS 식당 snapshot 최대 5개                                               |
| 홈                  | 매거진 배너와 현재 노출하는 인기 식당                                                   |
| 하시 PICK·인기 맛집 | 식당 첫 페이지 최대 10개                                                                |
| 식당 상세           | 요약·주소·평점·가격대·영업시간과 메뉴 첫 페이지 최대 10개                               |
| 메뉴 상세           | 선택 메뉴와 다른 메뉴 첫 페이지 최대 10개                                               |
| 매거진              | 배너 우선 병합 후 추천 매거진을 포함한 최대 10개                                        |

전체 URL 발견은 snapshot 크기를 늘리는 대신 sitemap이 담당합니다. 사용자가 무한 스크롤로 다음 페이지를 불러와도 runtime `ItemList`와 head는 최초 페이지 기준으로 유지해 metadata가 스크롤에 따라 계속 바뀌지 않게 합니다.

이미지는 의미 있는 alt를 사용하고 width/height를 명시합니다. 대표 이미지는 즉시 로드하고 목록 이미지는 lazy loading과 async decoding을 사용합니다.

## Browser Runtime Lifecycle

### 정적 URL로 직접 접근

1. Vercel이 URL별 프리렌더 HTML을 반환합니다.
2. 인증 세션 복원과 재검증은 develop의 `authSessionRestorePolicy.ts` 기준을 유지합니다. SEO 때문에 개인화 화면을 복원 전에 렌더링하지 않습니다.
3. layout effect가 프리렌더 snapshot을 제거하고 동일한 영역의 SPA가 화면을 이어받습니다.
4. `SeoProvider`는 현재 pathname과 정적 canonical이 일치하고 robots가 `index, follow` 또는 `noindex, follow`인지 확인합니다.
5. API loading 또는 일시적인 5xx 동안 검증된 정적 head를 유지합니다.
6. 필수 API가 성공하면 페이지의 `PageSeo`가 최신 page model을 등록합니다.
7. 유효하지 않은 param이나 확인된 404는 `NotFoundPage`의 `noindex, nofollow`로 교체합니다.

### SPA 내부 이동

SPA 이동에는 새 정적 문서를 내려받지 않으므로 route가 바뀌는 즉시 안전한 fallback을 적용합니다. 동적 페이지는 먼저 `noindex, follow`로 둡니다. 식당은 필수 API 성공 후에만 `index, follow`로 전환하고 메뉴는 성공 후에도 `noindex, follow`를 유지합니다. 이전 페이지의 canonical, Open Graph와 JSON-LD는 모두 제거하고 현재 페이지 소유 element만 남깁니다.

페이지 metadata는 데이터 준비 상태와 함께 등록합니다. loading, error 또는 불완전한 필수 데이터로 빈 SEO model을 만들어 기존 정적 head를 덮어쓰지 않습니다.

## Build API와 실패 정책

SEO build는 `VITE_API_BASE_URL`의 공개 endpoint만 사용합니다.

- network 오류, timeout과 HTTP 5xx는 최초 요청을 포함해 최대 3회 시도합니다.
- retry 전 대기 시간은 500ms, 1,000ms입니다.
- HTTP 4xx와 malformed 응답은 재시도하지 않습니다.
- 응답 봉투와 endpoint별 필수 배열, `hasNext`, `nextCursor` 타입을 모두 검증합니다.
- cursor가 반복되거나 `hasNext: true`인데 다음 cursor가 없으면 build를 실패시킵니다.
- 식당 상세 수집은 최대 4개 job만 동시에 실행합니다.
- 중복 ID와 canonical 충돌을 허용하지 않습니다.
- 필수 식별자·이름 누락이나 빈 식당 inventory를 부분 성공으로 처리하지 않습니다.

한 URL의 실패를 무시한 불완전한 sitemap은 배포하지 않습니다. build가 실패하면 Vercel의 이전 성공 배포본이 유지됩니다. 로그에는 수집 건수와 실패 위치만 기록하고 응답 원문이나 credential은 출력하지 않습니다.

## 외부 URL과 직렬화 보안

- API 문자열은 HTML text, attribute, XML과 JSON-LD 문맥별로 escape합니다.
- JSON-LD의 `<` 문자를 escape해 `</script>` 주입을 방지합니다.
- 매거진 SEO 링크는 build와 browser가 같은 내부 상세 URL 생성 규칙을 사용합니다.
- 홈·매거진 snapshot과 JSON-LD는 현재 UI처럼 `/magazines/{id}` 내부 상세 링크를 사용합니다. 외부 Instagram URL은 SEO 탐색 링크로 직렬화하지 않습니다.
- 인증 token, 사용자 응답과 API 응답 봉투 전체를 HTML에 직렬화하지 않습니다.

## 생성 파일과 HTTP 전달

```text
apps/client/dist/
├── index.html
├── robots.txt
├── sitemap.xml
├── public-noindex-shell.html
├── private-noindex-shell.html
├── 404.html
├── map/index.html
├── magazines/index.html
└── restaurants/
    ├── hashi-pick/index.html
    ├── popular/index.html
    ├── sns-hot/index.html
    └── {restaurantId}/
        ├── index.html
        └── menus/{menuId}/index.html
```

Vercel은 canonical URL을 build가 생성한 실제 HTML 파일로 명시적으로 연결합니다. 모든 URL을 SPA `index.html`로 보내는 포괄 rewrite는 사용하지 않습니다.

- 홈·목록·실제 식당·메뉴 canonical URL은 대응하는 디렉터리의 `index.html`로 rewrite합니다.
- 알려진 검색·탐색 route는 `public-noindex-shell.html`로 rewrite합니다.
- 인증·사용자 전용 route는 `private-noindex-shell.html`로 rewrite합니다.
- 생성되지 않은 식당·메뉴 ID는 rewrite 목적 파일이 없으므로, 알 수 없는 경로와 함께 `404.html` 및 HTTP 404를 반환합니다.
- 디렉터리형 `index.html`은 `cleanUrls`가 자동 해석하지 않으므로 `cleanUrls: false`를 사용하고, `trailingSlash: false`로 canonical의 slash 없는 형태를 유지합니다.

동적 식당·메뉴 HTML, sitemap, robots와 noindex shell은 PWA precache에서 제외합니다. service worker의 `navigateFallback`은 `null`로 비활성화합니다. navigation 요청은 캐시된 홈으로 대체하지 않고 서버의 route별 HTML 또는 실제 HTTP 404를 받습니다. 오프라인 navigation을 홈 화면으로 대체하는 동작은 제공하지 않습니다. service worker는 앱 실행에 필요한 JavaScript, CSS와 기본 asset을 cache해 콘텐츠 증가가 cache 크기 증가로 직결되지 않게 합니다.

## Sitemap과 Robots

`robots.txt`는 모든 공개 path의 crawl을 허용하고 sitemap 위치를 알립니다.

```text
User-agent: *
Allow: /

Sitemap: https://www.hashi.kr/sitemap.xml
```

비색인 페이지를 `Disallow`하지 않습니다. 검색로봇이 HTML을 읽어 `noindex`를 확인할 수 있어야 하기 때문입니다.

`sitemap.xml`에는 색인 대상의 절대 canonical URL만 넣습니다. 신뢰할 수 있는 수정 시각이 없으므로 `lastmod`, `changefreq`, `priority`를 임의로 만들지 않습니다. URL 50,000개 또는 비압축 50MB 한도에 도달하면 build를 실패시키고 sitemap index 분할을 별도 작업으로 도입합니다.

## 배포와 콘텐츠 운영

### QA 도메인 검색 제외

- `hashi-client-qa-gyeongbinmins-projects.vercel.app`과 `mobile-qa.hashi.kr`의 모든 경로에는 Vercel host 조건으로 `X-Robots-Tag: noindex`를 적용한다. HTML·sitemap·robots.txt·정적 파일을 포함하며 운영 도메인에는 이 헤더를 추가하지 않는다.
- QA에서도 운영용 title·canonical·robots 메타와 구조화 데이터를 검수할 수 있도록 HTML 생성과 runtime SEO 정책은 유지한다. 크롤러는 응답 헤더의 noindex를 함께 적용한다.
- robots.txt는 크롤링을 허용해 크롤러가 noindex 응답 헤더를 확인할 수 있게 한다. QA 도메인 변경 시 host 조건과 `vercelQaNoindex.test.ts`를 함께 갱신하고 배포 후 실제 응답을 확인한다.

SEO inventory는 production build 시점의 공개 API snapshot입니다. 새 식당이나 메뉴를 공개하는 운영 순서는 다음과 같습니다.

1. 백엔드에 공개 데이터를 등록합니다.
2. 클라이언트 production build를 실행합니다.
3. build가 전체 inventory, 정적 HTML, sitemap과 robots를 생성·검증합니다.
4. Vercel 배포가 성공한 뒤 새 URL을 외부에 노출합니다.
5. 검색엔진은 기존 sitemap URL을 다시 읽습니다.

다음 배포 전에 새 ID URL로 직접 접근하면 정적 파일이 없으므로 404가 될 수 있습니다. 콘텐츠 게시와 재배포를 자동 연결하는 기능은 현재 범위에 포함하지 않습니다.

Google Search Console과 네이버 서치어드바이저에는 `https://www.hashi.kr/sitemap.xml`을 각각 한 번 등록합니다. 페이지가 추가될 때 사이트맵 주소를 다시 만드는 것이 아니라 같은 파일의 내용이 배포마다 갱신됩니다. 대표 URL은 각 콘솔의 URL 검사 도구로 수집 상태를 확인합니다.

## 검증 기준

코드 변경은 다음 검증을 통과해야 합니다.

```bash
pnpm --filter @hashi/client lint
pnpm --filter @hashi/client typecheck
pnpm --filter @hashi/client test
pnpm --filter @hashi/client build
```

production build 후에는 다음 산출물 계약도 확인합니다.

- sitemap URL이 중복되지 않고 각 URL에 대응하는 HTML이 존재합니다.
- 색인 HTML마다 title, description, canonical과 robots가 정확히 하나씩 존재합니다.
- 모든 JSON-LD가 parse됩니다.
- private/noindex route가 sitemap에 포함되지 않습니다.
- HTML에 위험한 URL scheme, API 응답 봉투 또는 token이 없습니다.
- 동적 SEO HTML과 sitemap이 service worker precache에 포함되지 않습니다.
- 존재하지 않는 URL이 production에서 HTTP 404를 반환합니다.

## 변경 가이드

### 새 라우트 추가 시 필수 등록

포괄 SPA rewrite를 사용하지 않으므로, 새 라우트는 `ROUTES`와 화면 등록만으로 배포할 수 없습니다. `vercel.json`의 rewrite와 `apps/client/src/shared/seo/routePolicy.ts`의 정책을 함께 등록하고 페이지 명세에 색인 여부를 기록합니다. 비색인 사용자 화면은 private noindex shell로 연결합니다.

`pnpm --filter @hashi/client test seo/vercelRouting.test.ts src/shared/seo/routePolicy.test.ts`로 현재 ROUTES 전체의 서버 진입 경로와 SPA metadata를 검증합니다. 새 라우트가 실제 서버 404 또는 404 metadata로 빠지지 않아야 합니다. `/friend-invite`도 사용자 전용 비색인 경로로 등록되어 있습니다. 이후 라우트 추가 PR에도 같은 기준을 적용합니다.

### 새 색인 페이지 추가

1. 이 문서의 색인 정책과 URL source를 먼저 정의합니다.
2. `SeoPage` builder와 단위 테스트를 추가합니다.
3. build inventory와 artifact 생성 목록에 실제 URL 수집 규칙을 추가합니다.
4. runtime 페이지는 필수 데이터 성공 후 `PageSeo`를 등록합니다.
5. sitemap, Vercel routing, PWA 제외 정책과 페이지 `*.spec.md`를 함께 확인합니다.
6. 직접 접근, SPA 이동, 404와 malformed API 회귀 테스트를 추가합니다.

### 기존 페이지 정책 변경

canonical이나 robots를 한쪽에서 직접 수정하지 않습니다. 먼저 공용 builder 또는 route policy를 변경하고 build renderer와 runtime provider가 같은 model을 소비하는지 검증합니다.

## 현재 제외 범위

- 매거진 상세 자체 콘텐츠와 상세 URL 색인
- 검색결과, 지도 필터/좌표/개인 컬렉션 상태, 오늘의 식당, 예약·리뷰·사용자 화면 색인
- React SSR 서버 또는 검색로봇 전용 동적 렌더링
- 콘텐츠 게시 이벤트 기반 Vercel 자동 재배포
- Search Console·서치어드바이저 제출 자동화
- 검색 순위와 색인 완료 시점 보장

## 2026-12-01 develop 통합 기준

- 최신 `ROUTES`의 모든 명시적 경로는 서버 rewrite와 runtime SEO 정책으로 함께 분류합니다. 신규 컬렉션·프로필 수정·예약 완료·공지·약관 경로를 404로 오인하지 않습니다. 알려지지 않은 경로의 실제 HTTP 404 정책은 유지합니다.
- `/map`은 고정 대표 URL만 색인합니다. 제목은 `도쿄 맛집 지도 | 지역별 식당 탐색·예약 | HASHI`, canonical은 `https://www.hashi.kr/map`입니다. 지도 SDK 좌표, 만료 시각, 검색 세션, 개인 컬렉션은 build/runtime 구조화 데이터에 넣지 않습니다.
- 지도 카드 제목은 `/restaurants/{id}`의 실제 anchor입니다. 일반 클릭은 기존 패널을 열고, 수정 키 클릭·새 탭·링크 복사는 native anchor 동작을 유지합니다. 지도 패널 선택은 canonical을 식당 URL로 바꾸지 않습니다.
- 목록의 최초 조회 범위와 기존 lazy-tab 정책을 유지합니다. SEO를 위해 메뉴·리뷰 탭 API를 선조회하지 않습니다. 메뉴 목록은 실제 로드된 첫 범위만 등록합니다.
- 식당의 확인된 404는 `NotFoundPage`를 등록하고, 식당의 503·네트워크 등 일시 오류는 error boundary로 전달해 정적 head를 보존합니다. 메뉴는 최신 리디자인의 식당 정보·예약 액션을 유지하며 메뉴 영역에 로딩·없음·재시도를 표시합니다. 확인된 메뉴 404는 비색인 404 metadata를 등록하고, 메뉴의 일시 오류에서는 검증된 기존 head를 덮지 않습니다.
- HTML 삽입은 `String.replace` callback을 사용해 `$&`, `$``, `$'`를 치환 명령이 아닌 원문으로 보존합니다.
- 변경되지 않은 page model의 재렌더는 SEO 등록 effect를 다시 실행하지 않습니다.
- 검증: `seoRegression.test.ts`, route coverage, 산출물 생성, 지도 카드 클릭, 메뉴 서버 오류 및 기존 화면 회귀 테스트를 함께 실행합니다.

## GitHub 리뷰 반영 정책 (HASHI-152)

- 초기 색인 범위는 홈, 큐레이션 목록(SNS·PICK·인기), 지도 대표, 식당 상세, 매거진 목록이다. 메뉴 상세는 build/runtime 모두 `noindex, follow`이며 sitemap에서 제외한다.
- 메뉴의 비색인 정적 HTML은 실제 공개 API inventory에서 확인된 ID만 생성한다. 따라서 기존 공유·직접 접근과 유효하지 않은 ID의 HTTP 404를 유지한다. 메뉴 API 전체 수집 비용은 이 단계에서 유지하며, 줄이는 작업은 404 계약을 대체할 방법과 함께 별도 검토한다.
- 메뉴 색인은 식당별로 구별되는 설명·실제 가격/통화·공개 이미지 등 충분한 정보, 대표 메뉴 또는 확인된 검색 수요, 가격/공개 상태 변경 시 갱신 운영이 확보된 경우에만 다음 단계에서 검토한다. 현재는 대표 메뉴도 예외 없이 noindex다.
- 식당 `aggregateRating`은 build/runtime 모두 summary API의 `rating`, `reviewCount`를 사용한다. 리뷰 탭의 대기·실패·다른 집계값은 SEO 평점에 영향을 주지 않는다. summary 자체에 유효한 평점/양수 리뷰 수가 없으면 구조화 데이터에 평점을 만들지 않는다.
- 신규 식당/메뉴뿐 아니라 이름·설명·가격·평점·공개/삭제 상태가 바뀌어도 SEO inventory를 다시 수집하는 production build와 배포가 필요하다. 운영자가 콘텐츠 변경 후 재빌드·배포 성공 및 canonical/404/sitemap을 확인한다. 실패한 build는 배포하지 않고 직전 정상 배포를 유지한다. 자동 재배포 연결은 후속 범위다.
- 검증은 실제 설정에서 생성한 SW의 catch-all `NavigationRoute` 부재, 메뉴의 noindex/사이트맵 제외/유효 HTML 유지, 리뷰 API 상태별 summary 평점 유지와 기존 인증 복원 정책 테스트로 수행한다.
