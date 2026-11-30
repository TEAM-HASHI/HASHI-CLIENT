# Map assets and icon sources

- 디자인 기준: [지도 리디자인](https://www.figma.com/design/UHaom01PvoRx2wRCYa1kS1/Hashi.kr?node-id=11720-90561).
- 지도 배경은 Google Maps가 렌더링한다. `preview/`는 테스트·미리보기용이며 운영 지도 배경이나 식당 데이터로 사용하지 않는다.
- 지도 필터와 핀은 `@hashi/hds-icons`의 `RestaurantCategoryIcon`, `CafeCategoryIcon`, `BarCategoryIcon`을 재사용한다. 재검색과 지역 핀 꼬리는 `MapViewIcon`, `MapPinTailIcon`을 사용한다.
- HDS 원본 SVG는 `packages/hds-icons/src/rawIcons/`, 생성 컴포넌트는 `src/icons/`에서 관리한다. 생성 절차는 [Design System Icons](../../../../../../../docs/architecture/design-system-icons.md)를 따른다.
- `shared/assets/icons/map-toast-warning.svg`는 지도 상태 토스트의 경고 그림이다. 목록 조회 실패는 토스트 대신 오류 시트에서 안내한다.
- `loading-spinner.svg`, `error-mark.svg`는 지도 로딩·오류 안내 그림이다. 애니메이션과 reduced-motion, 접근 가능한 상태 안내는 `MapStatusView`가 담당한다.
- 아이콘에는 식당 데이터·좌표·선택·라우팅 로직을 넣지 않는다. 핀의 선택 상태·이름·평점은 `MapRestaurantMarker`가 담당한다.
