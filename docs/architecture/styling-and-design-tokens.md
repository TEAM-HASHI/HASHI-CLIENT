# Styling And Design Tokens

이 문서는 HASHI Client의 styling과 design token 경계를 정의합니다.

## Current State

현재 저장소에는 Tailwind CSS v4가 `apps/client`에 설정되어 있습니다.

공통 색상과 typography token은 `@hashi/hds-tokens`에서 관리합니다.
각 app은 Tailwind CSS v4 entry CSS에서 `@hashi/hds-tokens/styles.css`를 import해 Figma 디자인 시스템 토큰을 Tailwind utility로 노출합니다.

앱별 reset/base style은 각 app의 전역 CSS에서 관리합니다.

## Token Source

현재 `@hashi/hds-tokens/styles.css` 토큰은 HASHI Figma 디자인 시스템 기준입니다.

- Color source: Figma paint style과 Design system canvas label을 대조해 반영합니다.
- Typography source: Figma local text styles(`Header 1` ~ `Long Body 1`)를 반영합니다.
- Dark mode: 현재 기준 없음.

Figma local paint style 이름과 canvas label이 충돌하면, 사용자에게 보이는 Design system canvas label을 우선합니다.
Figma local paint style에만 있고 Design system canvas에 없는 값은 기본 토큰에서 제외합니다.
예외적으로 `Gradient_01`은 local paint style과 canvas label이 모두 있어 `gradient-01`로 정규화해 반영합니다.

## Styling Boundary

- 앱 화면 스타일과 reset/base style은 각 app에서 해결합니다.
- 여러 app/package가 공유하는 foundation token은 `packages/hds-tokens`에서 관리합니다.
- 제품 의미가 없는 UI primitive 스타일만 `packages/hds-ui`로 승격합니다.
- icon visual은 `packages/hds-icons`에서 관리합니다.
- `@hashi/hds-tokens`는 제품 도메인 의미가 없는 color, typography, gradient 같은 foundation token만 담습니다.

## Tailwind Rules

Tailwind CSS를 사용하는 경우:

- 공통 color, typography는 Tailwind v4 `@theme`에서 관리합니다.
- 조건부 class는 문자열 결합보다 `cn` 같은 유틸 사용을 우선합니다.
- `cn` 유틸을 도입하면 위치는 `apps/client/src/shared/utils`에서 시작합니다.
- 여러 패키지에서 같은 class merge 유틸이 필요해지면 별도 shared package 도입을 검토합니다.
- arbitrary value는 꼭 필요한 경우에만 사용합니다.
- Tailwind 기본 spacing scale로 표현 가능한 spacing/sizing 값은 arbitrary value 대신 scale class를 사용합니다.
  - 예: `size-[10px]` 대신 `size-2.5`
  - 예: `h-[58px]` 대신 `h-14.5`
  - 예: `mt-[42px]` 대신 `mt-10.5`
- `!important` 사용은 지양합니다.

## Current Token Shape

`@hashi/hds-tokens/styles.css`는 public entry CSS이고, 실제 토큰은 `packages/hds-tokens/src/tokens` 아래에서 카테고리별로 관리합니다.

- `font.css`: font family token
- `colors.css`: color token
- `gradients.css`: gradient token
- `shadows.css`: shadow token
- `motion.css`: motion animation utility
- `typography.css`: typography token과 `typo-*` utility
- `z-index.css`: z-index token. overlay, modal, toast처럼 전역 stacking 계층은 숫자를 직접 쓰지 않고 의미 기반 토큰으로 관리합니다.

현재 제공하는 utility namespace는 다음과 같습니다.

- Colors: `black`, `primary`, `secondary`, `cool-gray`, `warm-gray`, `palette-*-soft/strong`, semantic colors
- Gradients: `gradient-01`, `background-image-gradient-01`
- Shadows: `shadow-header`
- Motion: `animate-bottom-sheet-overlay-in`, `animate-bottom-sheet-overlay-out`, `animate-bottom-sheet-panel-in`, `animate-bottom-sheet-panel-out`, `animate-toast-enter`, `animate-toast-with-timeout`
- Typography: `typo-header-*`, `typo-sub-header-*`, `typo-body-*`, `typo-caption-*`, `typo-long-body-1`
- Font family: `font-sans` maps to `Pretendard` first, then system fallback
- Z-index: `z-base`, `z-raised`, `z-fixed`, `z-overlay`, `z-modal`, `z-toast`

공통 Black은 `--color-black: #101010`으로 정의하며 Tailwind 기본 Black(`#000000`)을 대체합니다. `text-black`, `bg-black` 및 Black을 사용하는 border/fill/stroke 등의 utility와 불투명도 변형에 공통 적용됩니다. 화면마다 동일한 색상을 하드코딩하지 않습니다. SVG 내부에 고정된 색상이나 별도 색상 토큰은 이 변경의 대상이 아닙니다.

### Chromatic Palette

PR #218 리뷰에 따라 컬렉션 커버와 색상 선택에서 반복되는 Figma 6색의 실제 값은 HDS에서 관리한다.
기존 토큰과 정확히 일치하는 빨강 배경과 초록 전경은 재사용하며, 나머지는 제품 상태를 담지 않는
`palette-{hue}-{soft|strong}` 색상 토큰으로 추가한다. 컬렉션 enum과 토큰의 연결은 앱에 둔다.

| 색상   | 배경 토큰             | 전경 토큰               |
| ------ | --------------------- | ----------------------- |
| red    | `primary-400`         | `palette-red-strong`    |
| orange | `palette-orange-soft` | `palette-orange-strong` |
| yellow | `palette-yellow-soft` | `palette-yellow-strong` |
| green  | `palette-green-soft`  | `secondary-500`         |
| blue   | `palette-blue-soft`   | `palette-blue-strong`   |
| purple | `palette-purple-soft` | `palette-purple-strong` |

추가 팔레트의 디자인 근거는 Figma `UHaom01PvoRx2wRCYa1kS1`, 커버 `8317:38262` 및 색상 참고
`8317:33661`, `8317:33646`이다. 기존 Design system canvas 토큰을 바꾸는 대신,
리뷰 요청으로 확인된 팔레트를 추가한다. `soft/strong`은 명암 역할이며 대비 접근성을 보장하는 등급은 아니다.

지도 컬렉션 핀은 Figma `8317:38305` 기준으로 기존 토큰을 재사용한다. 주황·노랑·초록은 위 표의 전경 토큰, 빨강·파랑·보라는 배경 토큰을 사용한다. 앱의 `COLLECTION_PIN_COLORS`에서 커버와 핀의 역할별 매핑을 구분하며, 생성·수정 화면의 색상 선택은 기존 커버 배경 토큰을 유지한다.

App entry CSS example:

```css
@import 'tailwindcss';
@import '@hashi/hds-tokens/styles.css';
```

`apps/client`는 버전을 고정한 Pretendard 공식 패키지의 가변 WOFF2 동적 서브셋을 Vite로 자체 호스팅합니다. 브라우저는 현재 화면의 문자 범위에 필요한 파일만 요청합니다. 공식 서브셋에서 빠진 확장 문자와 기호에는 같은 버전의 원본을 대체 글꼴로 사용합니다. 버전을 갱신할 때는 원본과 서브셋의 문자 범위를 대조하고, 일반 화면에서 원본 전체가 요청되지 않는지 확인합니다. 서비스 워커는 폰트를 사전 캐시하지 않고, 요청에 성공한 같은 출처의 폰트만 제한된 런타임 캐시에 보관합니다. 다운로드 전이나 요청 실패 시에는 기존 시스템 글꼴로 대체됩니다. 웹용 라이선스는 `/licenses/pretendard.txt`에 둡니다.

iOS RN은 공식 `PretendardVariable.woff2`를, Android RN은 WOFF2를 지원하지 않아 같은 버전의 공식 `PretendardVariable.ttf`를 Expo 빌드에서 등록합니다. `AppText`는 동일한 패밀리와 HDS 스타일을 사용하고 `fontWeight`로 굵기를 선택합니다. Android는 현재 쓰는 400과 600을 한 TTF에서 등록합니다. Android 10 미만에서는 가변 굵기가 정확한 인스턴스 대신 합성되어 표시될 수 있습니다. 폰트 버전을 갱신할 때는 웹 패키지와 두 네이티브 에셋을 같이 교체하고 각 플랫폼의 새 빌드에서 확인합니다.

iOS 앱은 같은 출처의 최상위 WebView에 시스템 글자 배율(최소 1)을 전달합니다. 배율이 바뀌면 스와이프 미리보기 이미지만 무효화하고, 페이지를 새로고침하지 않습니다. HDS 타이포그래피와 본문 글자를 확대하며, 달력처럼 글자가 잘리는 일부 컨트롤만 크기를 조정합니다. 루트 `rem`과 아이콘 크기는 바꾸지 않으며 일반 브라우저와 Android에는 배율을 전달하지 않습니다.

Tailwind CSS가 app 밖의 workspace package class를 생성해야 할 때는 app entry CSS에서 해당 package source를 `@source`로 명시합니다.
`@hashi/hds-ui` 컴포넌트가 token utility를 내부 class로 사용하기 시작하면 `apps/client`는 `packages/hds-ui/src`를 source로 포함합니다.

## Token Promotion Rule

토큰은 다음 조건을 만족할 때 공통화합니다.

- 두 개 이상의 화면 또는 컴포넌트에서 같은 의미로 반복됩니다.
- Figma token 또는 디자인 시스템 기준과 직접 대응됩니다.
- 값이 바뀔 때 호출부를 일일이 수정하는 비용이 큽니다.

공통화하지 않는 경우:

- 한 화면에서만 쓰는 임시 값입니다.
- 제품 도메인 의미가 강한 값입니다.
- 디자인 기준이 아직 확정되지 않았습니다.

## Font And Asset Rule

- 외부 CDN font를 기본으로 추가하지 않습니다.
- 별도 서비스 폰트를 제공하지 않는 앱은 system font stack을 사용합니다.
- 서비스 폰트가 확정되면 외부 CDN 대신 self-hosted `woff2` 방식으로 관리합니다.
- font asset이 필요하면 라이선스, 파일 용량, 캐싱 전략을 확인합니다.
- font asset이 필요하면 먼저 app 로컬 asset으로 시작하고, 여러 app/package에서 공유해야 할 때 token package 또는 별도 asset package로 승격합니다.

## Design System

- HDS component는 호출부에서 받은 `className`을 안전하게 병합할 수 있어야 합니다.
- HDS component 내부에 제품별 색상 의미를 넣지 않습니다.
- 앱 도메인 상태를 색상 token으로 바로 고정하지 않고 variant/tone API로 추상화합니다.
- 디자인 시스템 책임 경계는 [Design System](./design-system.md)을 따릅니다.
