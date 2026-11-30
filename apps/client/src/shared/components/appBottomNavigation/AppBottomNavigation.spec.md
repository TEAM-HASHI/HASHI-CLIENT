# AppBottomNavigation

- 앱 공통 하단 내비게이션. HDS BottomNavigation·기존 아이콘·라우트 상수를 재사용한다.
- Props: `selectedPathname?: string`(없으면 현재 경로), `onCurrentItemPress?: () => void`(활성 항목 재선택), `className?: string`.
- 비활성 항목은 홈·저장·지도·내 예약·마이의 기존 경로로 이동한다. 로그인 유도에서는 `location.state.from.pathname`을 선택값 계산에 사용한다.
- 지도 컬렉션 origin 해석과 지도 재선택 reset은 app/layout이 주입한다. 이 shared 컴포넌트는 features를 import하지 않는다.
- 비회원 소식 화면은 홈 선택값·홈 재선택 이동·84px 높이를 주입한다. 공통 레이아웃의 기본 하단 높이는 유지한다.
- PageFixedArea로 고정 영역을 등록한다. 버튼 이름·선택 상태·focus는 HDS 계약을 따른다.
- 검증: 기존 layout 지도 재선택 테스트, 알림 비회원 하단 메뉴 이동 테스트, 320/393/430px overflow 확인.
