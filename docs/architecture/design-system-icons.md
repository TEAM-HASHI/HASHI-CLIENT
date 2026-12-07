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

현재 `src/rawIcons/*.svg`를 `pnpm --filter @hashi/hds-icons gen:icons`로 변환합니다. 설치된 SVGR이 `src/icons/*.tsx`와 icon barrel을 생성합니다. 생성 컴포넌트는 SVGProps를 받고 기본 크기는 1em이며, 호출부가 크기·색상·접근성 속성을 지정합니다.

같은 명령이 RN에서 쓰는 하단 탭·검색·토스트의 SVG 데이터를 `packages/hds-icons-native/src/artwork.ts`에 생성합니다. 앱의 공개 import는 `@hashi/hds-icons/native`이며, 내부 패키지가 모바일과 같은 React·`react-native-svg`를 사용합니다. 웹의 기본 아이콘 진입점은 이 렌더러를 불러오지 않습니다. 그림을 바꿀 때는 원본 SVG를 수정한 뒤 다시 생성합니다.

지도·검색 경고 토스트는 같은 SVG 원본에서 웹 컴포넌트와 RN XML을 생성합니다. 기본 크기 26×26과 원본 색을 유지합니다. 웹 아이콘 전체를 다시 만들지 않고 RN XML만 갱신하려면 `pnpm --filter @hashi/hds-icons gen:icons --native-only`를 사용합니다.

## Public API

아이콘은 `@hashi/hds-icons`에서 import합니다.

```ts
import { CheckIcon } from '@hashi/hds-icons'
import type { IconProps } from '@hashi/hds-icons'
```

Root entry는 public icon component와 `IconProps`만 노출합니다.

RN은 `@hashi/hds-icons/native`에서 필요한 컴포넌트만 가져옵니다. `size`는 가로·세로에 같이 적용합니다. 단색 아이콘만 `color`를 지원하며, 경고 아이콘은 원본 색을 유지합니다. 예약 탭 아이콘은 흰 구분선을 유지하고 `selected`로 전경색을 선택합니다. SVG 렌더러는 모바일과 같은 버전을 사용합니다.

## Naming

- icon component는 `PascalCase`와 `Icon` suffix를 사용합니다.
- 파일명은 component 이름과 맞춥니다.
- 생성 컴포넌트는 `SVGProps<SVGSVGElement>`를 사용하며, 기존 public `IconProps` 타입도 유지합니다.

Recommended:

```text
src/icons/CheckIcon.tsx
src/icons/ChevronDownIcon.tsx
```

## Placement Criteria

`packages/hds-icons`에 둘 수 있는 경우:

- 여러 화면에서 같은 의미와 형태로 재사용합니다.
- 제품 copy, route, API, logging, analytics에 의존하지 않습니다.
- Figma design-system asset 또는 제품 비의존 primitive icon입니다.

앱 내부에 둬야 하는 경우:

- 한 화면의 도메인 로직이나 노출 조건과 분리할 수 없습니다. 현재 사용처가 하나라는 이유만으로 재사용 가능한 순수 그림을 배제하지는 않습니다.
- 아이콘 이름, 의미, 노출 조건이 특정 제품 도메인에 묶입니다.
- 서버 응답, 라우팅, 이벤트 로깅 등 제품별 동작과 함께 바뀔 가능성이 큽니다.

## SVG Safety

외부 SVG를 복사해 아이콘으로 추가할 때는 아래 입력을 허용하지 않습니다.

- `<script>`, `<foreignObject>`, `<iframe>`, `<object>`, `<embed>`
- `onclick`, `onload` 같은 `on*` 이벤트 속성
- `javascript:` URL
- 외부 `href` 또는 `xlink:href`

`href`와 `xlink:href`는 같은 SVG 내부 symbol이나 gradient를 참조하는 `#id` fragment만 허용합니다.

## Generation Pipeline

- 입력: `src/rawIcons/`의 kebab-case SVG.
- 실행: `pnpm --filter @hashi/hds-icons gen:icons`.
- 출력: `src/icons/*Icon.tsx`와 `src/icons/index.ts`; root entry에서 재노출합니다.
- SVG 원본을 둔 아이콘은 재생성한다. 원본 SVG 없이 직접 작성한 `src/icons/*Icon.tsx`도 유지하고 barrel에 포함한다. 원본을 삭제해 아이콘을 폐기할 때는 해당 TSX도 함께 삭제한다.
- `NotificationBellIcon`은 별도 SVG 파일 없이 React 컴포넌트로 관리한다. `SVGProps`, 기본 1em 크기, currentColor 본체와 고정 빨간 표시를 사용한다. 반복 렌더링 시 mask ID는 `useId`로 분리한다. 홈의 노출·이동 정책은 앱에서 관리한다.
- 재생성 후 기존 수동 보정까지 변경되지 않는지 diff를 검토합니다.
- 별도의 check 명령과 SVG 내용 안전성 자동 검증은 아직 없습니다. 위 SVG Safety 항목과 lint/typecheck/build로 확인합니다.

지도 필터와 핀은 RestaurantCategoryIcon, CafeCategoryIcon, BarCategoryIcon을 함께 사용합니다. MapViewIcon과 MapPinTailIcon을 포함한 지도 아이콘도 동일한 생성 파이프라인을 따릅니다. 이름·평점·선택·disabled 동작과 지도 좌표 처리는 앱에 남깁니다.

## 알림 화면에서 사용하는 순수 그림

- CalendarNewIcon·CalendarPendingIcon·CalendarCheckIcon·CalendarCancelIcon은 달력과 상태 표시의 벡터 그림만 제공한다.
- ClockLineIcon·WarningOutlineIcon·WarningToastIcon·ChecklistIcon·ChecklistSuccessIcon·PaperPlaneIcon도 동일한 rawIcons → SVGR → public export 경로로 관리한다. 원본 Figma 노드 출처는 소식 패널의 `NotificationNews.spec.md`에 기록한다.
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
