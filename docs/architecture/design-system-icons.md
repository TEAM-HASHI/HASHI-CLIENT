# Design System Icons

공통 아이콘은 `packages/hds-icons`에서 React 컴포넌트로 관리합니다.
패키지 전체 역할은 [Design System](./design-system.md)을 따릅니다.

## Current Structure

```text
packages/hds-icons/src/
  index.ts
  types.ts
  rawIcons/
    check.svg
  icons/
    CheckIcon.tsx
    index.ts
```

설치된 SVGR이 `src/rawIcons/*.svg`에서 `src/icons/*.tsx`와 icon barrel을 생성합니다. 생성 컴포넌트는 SVGProps를 받고 기본 크기는 일반적으로 1em입니다. 고정 크기를 유지해야 하는 아이콘은 생성기에서 원본 크기를 보존하며, 호출부에서 필요한 SVG 속성을 지정할 수 있습니다.

같은 생성기가 RN에서 쓰는 하단 탭·검색·토스트의 SVG 데이터를 `packages/hds-icons-native/src/artwork.ts`에 생성합니다. 앱의 공개 import는 `@hashi/hds-icons/native`이며, 내부 패키지가 모바일과 같은 React·`react-native-svg`를 사용합니다. 웹의 기본 아이콘 진입점은 이 렌더러를 불러오지 않습니다. 그림을 바꿀 때는 원본 SVG를 수정한 뒤 아래 생성 절차를 따릅니다.

26×26 경고 삼각형은 `warning-triangle-26.svg` 하나에서 고정색 두 종류(`WarningTriangleLightIcon`: `#F6F6F6`, `WarningTriangleDarkIcon`: `#273033`)를 생성합니다. 검색·지도는 밝은 아이콘을 쓰지만 기존 브리지 ID를 각각 유지합니다. 공지의 웹 토스트는 밝은 아이콘을 24px로 표시합니다. RN에는 실제로 쓰이는 밝은 아이콘과 기존 `note` 메시지용 24×24 레거시 원본만 제공합니다. 웹 두 변형만 재생성하려면 `pnpm --filter @hashi/hds-icons gen:icons --web-icons=warning-triangle-26`을 사용합니다.

## Public API

아이콘은 `@hashi/hds-icons`에서 import합니다.

```ts
import { CheckIcon } from '@hashi/hds-icons'
import type { IconProps } from '@hashi/hds-icons'
```

Root entry는 public icon component와 `IconProps`만 노출합니다.

RN은 `@hashi/hds-icons/native`에서 필요한 컴포넌트만 가져옵니다. `size`는 가로·세로에 같이 적용합니다. 단색 아이콘만 `color`를 지원하며, 경고 아이콘은 원본 색을 유지합니다. 예약 탭 아이콘은 흰 구분선을 유지하고 `selected`로 전경색을 선택합니다. SVG 렌더러는 모바일과 같은 버전을 사용합니다.

웹 단색 아이콘의 전경은 `currentColor`를 사용하며 SVG 루트에서 색을 고정하지 않습니다. 사용처는 `color` 속성이나 스타일을 지정하거나 부모의 색을 상속하고, 기존 아이콘을 이관할 때는 사용처에서 원래 색을 유지합니다. 다색 아이콘의 원본 색, 단색 아이콘의 고정 바탕, 마스크에 쓰이는 흰색은 외부 색상으로 치환하지 않습니다. `UnlockedIcon`은 흰 바탕을 유지하고 전경만 바뀝니다. `UnlockedIcon`과 `TrashIcon`은 웹에서만 공개합니다. `TrashIcon`의 마스크와 클립 ID는 생성기가 렌더 인스턴스별로 분리합니다.

## Reuse Before Adding

- 새 SVG를 추가하기 전에 HDS 원본과 공개 컴포넌트, 기존 사용처를 확인합니다. 이름이 달라도 모양, 상태, 선 굵기, 색상 변경 방식이 같으면 기존 컴포넌트를 사용합니다. 사용처에서 크기나 단색 전경색만 바꿀 수 있다면 SVG를 복제하지 않습니다.
- 변경 요약이나 PR에 재사용한 컴포넌트 이름과 import 경로를 남깁니다. 새 아이콘이 필요하면 가장 비슷한 기존 아이콘과 재사용할 수 없는 차이를 적습니다. RN에만 export가 없다면 기존 SVG를 공유합니다.

## Naming

- icon component는 `PascalCase`와 `Icon` suffix를 사용합니다.
- HDS 아이콘은 사용 화면이나 기능이 아니라 그림의 모양과 변형(외곽선, 채움, 색상 등)으로 이름을 짓습니다. 예를 들어 `MapToastWarningIcon` 대신 `WarningTriangleLightIcon`, `PaymentInformationIcon` 대신 `InfoCircleCompactIcon`처럼 다른 화면에서도 의미가 통하는 이름을 사용합니다.
- 새 이름이 필요해도 기존 앱과 웹이 주고받는 브리지 ID는 컴포넌트 이름과 별개로 유지합니다.
- 파일명은 component 이름과 맞춥니다.
- 생성 컴포넌트는 `SVGProps<SVGSVGElement>`를 사용하며, 기존 public `IconProps` 타입도 유지합니다.

Recommended:

```text
src/icons/CheckIcon.tsx
src/icons/ChevronDownIcon.tsx
```

## Placement Criteria

- 버튼·상태·탐색 등에 쓰는 UI 아이콘은 사용처가 한 곳뿐이어도 `packages/hds-icons`에서 관리합니다. `apps/client` 등 앱 내부에 UI 아이콘 파일, 인라인 SVG 그림, 별도 아이콘 컴포넌트를 추가하지 않습니다.
- 아이콘의 노출 조건, 접근성 레이블, 라우팅, 서버 응답 처리와 클릭 동작은 앱에 둡니다. 화면 전용 동작이 있어도 아이콘 그림은 HDS에서 가져옵니다.
- 로고·파비콘·PWA 아이콘과 화면 전용 그래픽(빈 화면 삽화, 지도 로딩 스피너, 친구 초대 안내 그림, 이벤트 배너 코인)은 앱에 둡니다. 파일 형식이 아니라 실제 사용 목적을 기준으로 구분합니다.

앱의 WebView 안에서 표시하는 아이콘은 웹 export를 계속 사용합니다. 실제 RN 화면에서 같은 공용 아이콘을 렌더링할 때만 동일 SVG 원본을 native 생성 목록과 공개 export에 추가합니다. 작업 절차는 [HDS Icon 스킬](../../.agents/skills/hds-icon/SKILL.md)을 따릅니다.

## SVG Safety

외부 SVG를 복사해 아이콘으로 추가할 때는 아래 입력을 허용하지 않습니다.

- `<script>`, `<foreignObject>`, `<iframe>`, `<object>`, `<embed>`
- `onclick`, `onload` 같은 `on*` 이벤트 속성
- `javascript:` URL
- 외부 `href` 또는 `xlink:href`

`href`와 `xlink:href`는 같은 SVG 내부 symbol이나 gradient를 참조하는 `#id` fragment만 허용합니다.

## Generation Pipeline

- 입력: `src/rawIcons/`의 kebab-case SVG.
- 웹은 `pnpm --filter @hashi/hds-icons gen:icons --web-icons=trash,unlocked`처럼 변경한 SVG 이름만 지정해 해당 웹 컴포넌트와 웹 barrel을 갱신합니다. 다른 아이콘의 수동 보정을 덮어쓸 수 있으므로 평소 작업에서 옵션 없이 전체 생성하지 않습니다.
- 같은 변경이 RN에도 영향을 주면 `pnpm --filter @hashi/hds-icons gen:icons --native-only`를 별도로 실행합니다.
- 출력: `src/icons/*Icon.tsx`와 `src/icons/index.ts`; root entry에서 재노출합니다.
- SVG 원본을 둔 아이콘은 재생성한다. 원본 SVG 없이 직접 작성한 `src/icons/*Icon.tsx`도 유지하고 barrel에 포함한다. 원본을 삭제해 아이콘을 폐기할 때는 해당 TSX도 함께 삭제한다.
- `NotificationBellIcon`은 별도 SVG 파일 없이 React 컴포넌트로 관리한다. `SVGProps`, 기본 1em 크기, currentColor 본체와 고정 빨간 표시를 사용한다. 반복 렌더링 시 mask ID는 `useId`로 분리한다. 홈의 노출·이동 정책은 앱에서 관리한다.
- 재생성 후 기존 수동 보정까지 변경되지 않는지 diff를 검토합니다.
- 별도의 check 명령과 SVG 내용 안전성 자동 검증은 아직 없습니다. 위 SVG Safety 항목과 lint/typecheck/build로 확인합니다.

지도 필터와 핀은 RestaurantCategoryIcon, CafeCategoryIcon, BarCategoryIcon을 함께 사용합니다. MapViewIcon과 MapPinTailIcon을 포함한 지도 아이콘도 동일한 생성 파이프라인을 따릅니다. 이름·평점·선택·disabled 동작과 지도 좌표 처리는 앱에 남깁니다.

## 알림 화면에서 사용하는 순수 그림

- CalendarNewIcon·CalendarPendingIcon·CalendarCheckIcon·CalendarCancelIcon은 달력과 상태 표시의 벡터 그림만 제공한다.
- ClockLineIcon·WarningOutlineIcon·ChecklistIcon·ChecklistSuccessIcon·PaperPlaneIcon도 동일한 rawIcons → SVGR → public export 경로로 관리한다. 원본 Figma 노드 출처는 소식 패널의 `NotificationNews.spec.md`에 기록한다.
- 입금 표시에는 기존 MoneySmallIcon의 경로를 재사용한다. 색상·크기와 읽음 스타일, 알림 종류와 그림의 매핑은 앱 호출부가 소유한다. HDS 아이콘에 알림 모델·라우트·조회 상태를 넣지 않는다.

## Review Checklist

- [ ] 이 아이콘이 `packages/hds-icons`에 속하는지 확인했습니다.
- [ ] app-specific icon placement를 검토했습니다.
- [ ] component 이름이 `Icon` suffix를 사용합니다.
- [ ] public import가 `@hashi/hds-icons`에서 동작합니다.
- [ ] SVG 안전 기준을 확인했습니다.

## Verification

```bash
pnpm --filter @hashi/hds-icons lint
pnpm --filter @hashi/hds-icons typecheck
pnpm --filter @hashi/hds-icons build
pnpm format:check
```
