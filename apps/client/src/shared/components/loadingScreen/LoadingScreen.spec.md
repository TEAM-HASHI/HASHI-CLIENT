# LoadingScreen

## Purpose

`LoadingScreen`은 route lazy loading처럼 화면 전체 fallback이 필요한 경우에 보여주는 공통 loading UI입니다.

## Public API

```tsx
<LoadingScreen />
<LoadingScreen message="정보를 불러오고 있어요" />
```

| Prop        | Type        | Required | Description                             |
| ----------- | ----------- | -------- | --------------------------------------- |
| `message`   | `ReactNode` | no       | 로딩 화면에 노출할 안내 문구            |
| `className` | `string`    | no       | 사용처에서 layout을 보정하기 위한 class |

`div` element의 기본 props를 받을 수 있지만, children은 컴포넌트가 소유합니다.

## Requirements

- 기본 문구는 `맛있는 예약을 준비하고 있어요.`입니다. 호출부에서 전달한 문구를 우선 표시합니다.
- 초밥 Lottie 데이터는 화면이 표시될 때 불러오고 서비스워커 사전 캐시에 포함하지 않습니다. 일반 설정에서는 반복 재생합니다. 모션 줄이기 설정을 사용하면 첫 장면을 표시하며, 애니메이션을 불러오지 못해도 안내 문구를 표시합니다.
- graphic은 장식 이미지로 처리하고, 안내 문구가 접근 가능한 status 역할을 담당합니다.
- root는 전체 viewport 높이를 채우고 중앙 정렬합니다.
- root는 landmark 중첩을 피하기 위해 `main`이 아닌 `div`로 렌더링합니다.
- root는 `aria-busy="true"`를 가집니다.
- 안내 문구는 `role="status"`와 `aria-live="polite"`를 가집니다.

## Usage Policy

- route lazy loading fallback에서 사용합니다.
- route lazy loading fallback은 route branch 단위 `Suspense`에서 렌더링합니다.
  - lazy page 선언과 목록은 `apps/client/src/app/router/lazy.ts`가 소유합니다.
  - fallback 노출 지연과 최소 표시 시간은 `apps/client/src/app/router/routeLoadingPolicy.ts`가 소유합니다.
  - `Suspense` boundary와 `LoadingScreen` 렌더링은 `apps/client/src/app/router/RouteLoadingBoundary.tsx`가 소유합니다.
  - 앱 전체를 감싸는 전역 `Suspense` fallback으로 사용하지 않습니다.
  - lazy page가 `BottomNavigationLayout` 아래에 있더라도 fallback 중에는 하단 네비게이션을 함께 숨기고 `LoadingScreen`만 노출합니다.
  - page 또는 layout보다 바깥의 route branch에서 fallback 범위를 소유합니다.
- page 또는 section 내부 Suspense가 화면 전체 loading을 의도할 때 명시적으로 fallback에 주입합니다.
- page 내부 API loading state에서도 같은 전체 화면 로딩이 필요할 때 명시적으로 재사용할 수 있습니다.
- 앱 전역 `AsyncBoundary`의 기본 fallback으로 사용하지 않습니다.
- 버튼 제출 중처럼 화면 전체를 막을 필요가 없는 경우에는 HDS `Button`의 loading 상태를 우선 사용합니다.

## Verification

- `LoadingScreen` 기본 문구와 custom message 렌더링을 확인합니다.
- 실제 route 설정에 포함된 lazy page fallback이 `LoadingScreen`을 사용하고 하단 네비게이션을 함께 렌더링하지 않는지 확인합니다.
