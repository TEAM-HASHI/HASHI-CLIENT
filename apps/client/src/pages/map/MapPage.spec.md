# MapPage

## HASHI-265 지도 화면 리디자인 (2026-11-23)

- 디자인 기준은 [지도 확대](https://www.figma.com/design/UHaom01PvoRx2wRCYa1kS1/Hashi.kr?node-id=11720-90561)와 필터 `11774:86149`다. 카테고리 명칭·순서와 상태 동작은 기획명세를 우선한다. `전체 → 카페 → 음식점 → 주점`을 표시하며 `음식점`의 API 값은 `restaurant`다.
- 카테고리 아이콘은 필터와 핀에서 재사용한다.
- 선택된 카테고리는 시각적으로 강조하고 `aria-pressed`로 상태를 전달한다.
- 기존 HDS Chip은 문자열 라벨·count 전용이므로 아이콘을 포함한 지도 칩은 MapToolbar 내부 native button으로 구성한다. `aria-pressed`, 키보드 포커스, 동일 카테고리 재선택 해제는 기존 제어 상태에 연결한다.
- Figma `11720:90561`의 5개 상태를 대조한다. 기본 확대 지도 `11720:91327`, 현재 위치 재검색 `11773:73953`, 지역 결과 없음 `11773:74287`, 필터 결과 없음 `11773:74626`, 목록 조회 실패 `11773:74966`가 대상이다.
- 목록은 핸들의 드래그·키보드 확장을 제공하며 지도 조작 시 접힌다. 조회 상태별 확장 가능 여부는 아래 상태 정책을 따른다.
- 상태 안내는 기존 HDS Toast와 경고 아이콘을 재사용하며 지역·필터 빈 결과의 문구와 핀 제거 규칙을 유지한다.
- 사용자 확정(2026-11-30): 기획 우선 기준에 따라 최초·재조회 목록 실패 시 오류 시트를 일반 높이로 열어 동일 요청 재시도를 바로 제공한다. 이전의 토스트·접힌 시트 결정을 대체한다. 503의 유효한 이전 결과와 추가 조회 실패의 기존 목록·재시도 동작은 보존한다.
- 입력 조건 오류·지도 SDK 또는 지역 설정 오류는 각각의 기존 안내와 재시도 흐름을 사용한다. API 경로·조회 조건·페이지네이션·좌표 유효기간·Google 출처 표시는 기존 계약을 따른다. 동작 기준은 기획명세를 따른다.

## 짧은 화면과 지도 라벨

- 최초·지역·검색 결과 fit 여백은 실제 지도 크기에 맞춘다. 배포 환경이나 Map ID별 별도 UI로 분기하지 않는다.
- 지역 라벨은 실제 좌표를 변경하지 않고 화면 공간에 배치한다. 검색·분류 UI와 지도 경계에서 충돌을 피하며 화면 밖 지역을 강제로 안으로 끌어오지 않는다.
- 아주 짧고 좁은 지도에서는 모든 지역 라벨과 지도 컨트롤을 동시에 배치할 공간이 부족할 수 있다. 카메라·라벨 충돌 회귀 검증은 유지한다.

## HASHI-245 1차 QA 반영 (2026-10-28)

- 외부 카카오 로그인 복귀는 예외적으로 `sessionStorage['hashi:map:oauth-resume:v1']`의 일회용 체크포인트를 사용한다. 지도에서 `/login-required`로 이동한 뒤 카카오 버튼을 누를 때만 저장하며, 인증된 지도 진입 시 검증·소비한다. 앱 메모리가 초기화돼도 조건·카메라·이미 조회한 페이지·선택 식당·상세 높이·탭·스크롤을 복원한다. 원래 이탈 시점부터 5분의 만료는 연장하지 않는다. 일반 새로고침 영속화나 새 탭 공유로 확대하지 않는다.
- 체크포인트에는 토큰·저장 모달 의도·저장 요청을 넣지 않으며, 로그인 후 자동 저장이나 저장 모달 재개는 하지 않는다. 버전·시간·스냅샷 구조를 검증하고 만료/손상/저장소 오류는 무시한다. 지도 초기화·비로그인 지도 재진입·다른 출처 로그인 시작 시 체크포인트도 제거해 취소된 로그인의 이전 상태가 최신 지도를 덮지 않도록 한다.
- 정렬 메뉴는 Figma `10043:174204`를 따른다. 비선택 옵션도 활성 상태이며 기존 키보드 선택·Escape·포커스 복원을 유지한다.
- 지도 식당 상세의 예약하기는 기존 식당 예약 입력 route를 사용한다. 뒤로가기 및 입력 후 `그만두기`로 복귀하면 지도 조건·선택 식당·상세 높이·탭·스크롤을 기존 메모리 세션에서 복원한다. 비로그인 사용자는 기존 로그인 유도로 연결한다.
- 목록 카드의 제목·메타 정보·여백·사진을 선택하면 동일한 식당 요약 패널을 연다. 저장 버튼은 독립적인 액션이며 식당 선택을 발생시키지 않는다. 키보드로 접근 가능한 상세 보기 버튼을 유지한다.
- 식당 목록의 최초·조건 변경·재검색은 로딩 스피너와 접근 가능한 상태 안내를 표시한다. 추가 조회는 기존 목록을 유지하고 하단에 로딩 상태를 표시한다. reduced-motion에서는 애니메이션을 중단한다.
- 목록 제목과 정렬은 DragPanel의 `header` slot에 배치해 목록 스크롤과 분리한다. 성공한 비어 있지 않은 목록에만 표시하며 오류·빈 상태의 기존 정책은 유지한다.
- 일반 지도 식당 목록의 `지도로 보기` footer 버튼을 제거한다. 공통 DragPanel의 핸들·키보드·지도 조작을 통한 축소와 목록 스크롤 보존은 유지한다. 저장 페이지의 컬렉션 지도 진입 버튼은 변경하지 않는다.
- 결과가 있는 기본 지도 목록은 최대 확장 시 검색창·분류 영역을 덮고, 필터 목록은 검색창·분류 영역을 유지한다. 확장 목록에 가려진 지도·지도 버튼은 키보드 포커스와 접근성 탐색에서 제외하며 목록을 줄이면 복구한다. SDK와 카메라 상태는 유지한다. 빈 상태의 별도 높이·확장 정책은 유지한다.
- 일반 지도 목록·식당 상세 및 사진 가로 목록에서 스크롤바만 숨기고 스크롤 기능은 유지한다. 공통 HDS DragPanel 구현과 공개 API는 변경하지 않는다.
- 좁은 화면에서도 지도 좌표 출처와 북마크가 서로 가리지 않도록 하며, 출처 표시를 숨기거나 삭제하지 않는다.

## 컬렉션 연결 (2026-10-23)

- 북마크 FAB는 Figma `8317:39104`에 맞춘 비모달 컬렉션 목록 패널을 연다. 지도와 지도 탭 내비게이션은 유지하고, 기존 식당 목록 패널은 가린다. 생성·커버·저장 수·메뉴는 기존 컬렉션 API 화면을 재사용하며 세부 기준은 `saved/CollectionApi.spec.md`를 따른다.

- 컬렉션 지도 진입은 `CollectionMapQueryPage`가 기존 `MapViewport`와 컬렉션 API 화면을 조립한다. 일반 지도 조회·카메라·SDK 구현은 재사용한다.
- 지도 목록·상세의 저장 버튼은 기존 컬렉션 선택창을 열며, 저장 후 식당별 저장 여부·개수를 갱신한다.
- 전체 핀 조회·인증 세션·정렬/필터 복귀 계약은 `saved/CollectionApi.spec.md`를 따른다.

Jira: HASHI-265 (리디자인), HASHI-232 (API integration), HASHI-215 (publishing). Google Maps SDK와 기존 지도·상세·사진 API를 사용한다.

## 추가 유즈케이스 설계 (2026-10-17 갱신)

이 절은 승인된 목표다. HASHI-232는 서버 지역·목록·좌표·상세 계약을 연결한다. 자동 테스트의 응답 대역과 운영 데이터를 구분하며, 지역 설정 503을 샘플 성공 데이터로 대체하지 않는다.

### 기준과 범위

- 기획 기준: [MAP_MAIN](https://github.com/TEAM-HASHI/HASHI-PLAN/blob/main/02_PRODUCT_SPEC/MAP/MAP_MAIN/MAP_MAIN.md), [MAP_FILTERED](https://github.com/TEAM-HASHI/HASHI-PLAN/blob/main/02_PRODUCT_SPEC/SPRINT2/REDESIGN/MAP_FILTERED/MAP_FILTERED.md). 2026-12-04 원격 main `219134d`로 재확인했다. 명세의 명칭·순서·상태 동작을 따르며, 아래 확정된 상태 정책을 적용한다.
- 사용자 확정: 빈 결과는 그림에 남은 핀이 아니라 기획 문서의 핀 제거 규칙을 따른다.
- 기획 확정(2026-12-01, 사용자가 전달한 기획 답변): 현재 위치 재검색 0건은 토스트와 접힌 시트를 유지한다. 검색·필터 0건은 토스트와 결과 없음 안내 시트를 자동으로 펼치고 사용자가 접고 펼칠 수 있게 한다.
- 검색·필터 0건은 [일반 높이 빈 상태](https://www.figma.com/design/UHaom01PvoRx2wRCYa1kS1/Hashi.kr?node-id=12774-74630)와 [최대 높이 빈 상태](https://www.figma.com/design/UHaom01PvoRx2wRCYa1kS1/Hashi.kr?node-id=12774-74677)를 반영한다. 예약 요청은 기존 어디든 예약 경로를 사용하며, 비로그인 시 로그인 안내 시트를 표시하고 인증 후 해당 경로로 연결한다.
- 로딩 디자인: [적용 화면 모음](https://www.figma.com/design/UHaom01PvoRx2wRCYa1kS1/Hashi.kr?node-id=10577-100033). 지도 및 선택 식당 요약·목록은 기존 공통 스피너를 재사용한다. 상세 탭 내부는 일반 식당 상세의 공통 표시를 따른다.
- 카테고리의 표시 명칭·순서는 위 HASHI-265 절을 따른다.
- Figma 추가 유즈케이스: [재검색](https://www.figma.com/design/UHaom01PvoRx2wRCYa1kS1/Hashi.kr?node-id=10043-182001), [스피너](https://www.figma.com/design/UHaom01PvoRx2wRCYa1kS1/Hashi.kr?node-id=10057-135279), [오류](https://www.figma.com/design/UHaom01PvoRx2wRCYa1kS1/Hashi.kr?node-id=9984-85562), [토스트](https://www.figma.com/design/UHaom01PvoRx2wRCYa1kS1/Hashi.kr?node-id=10043-183098), [검색 X](https://www.figma.com/design/UHaom01PvoRx2wRCYa1kS1/Hashi.kr?node-id=9984-55671), [상세 닫기](https://www.figma.com/design/UHaom01PvoRx2wRCYa1kS1/Hashi.kr?node-id=9965-71086).
- 지도와 검색의 프론트 동작, 화면 상태, 복원 흐름을 구현한다. 컬렉션 자체 및 예약 기능의 신규 구현은 제외한다.
- 실제 식당 API 지원 여부는 구현 전 계약을 확인한다. 확인되지 않은 endpoint나 좌표 필드를 만들지 않는다. 미지원 기능은 명시적 미지원 상태로 표시한다. 오류·추가 조회는 테스트 대역으로 검증하며 운영 화면에 가짜 오류나 성공을 만들지 않는다.

### 지도·조회 상태 분리

- 현재 카메라(center/zoom/bounds), 마지막 조회 조건(bounds/keyword/category/sort/region), 결과, 선택 식당, 목록·상세 패널 상태를 별도로 관리한다.
- 지역 묶음 표시 여부는 조건과 줌에서 파생한다. 기존 `isExploring`을 영구 전환 플래그로 사용하지 않는다.
- 사용자 조작과 프로그램 이동(최초 fit, 지역 선택, 검색 결과 fit, 복원)을 구분한다. 프로그램 이동은 재검색 버튼이나 사용자 이동 처리를 발생시키지 않는다.
- 최초 fit에서 얻은 최소 줌은 이후 지역·상세 선택이나 패널 높이 변경으로 덮어쓰지 않는다.
- SDK 준비 전 식당·지역을 선택해도 최초 fit을 마친 뒤 선택 카메라를 적용하여 초기 최소 줌을 보존한다.
- 세션 카메라는 최초 최소 줌도 보존한다. 복귀 시 달라진 패널 높이로 계산한 fit 줌이 저장 줌을 덮어쓰지 않는다.
- 검색어가 없고 사용자 조작이 끝나면 최초 fit에서 얻은 최소 줌까지 축소했을 때 지역 묶음으로 복원하고, 최소 줌+1 이상이면 개별 핀으로 전환한다. 중간 소수 줌은 직전 모드를 유지한다. 초기 진입은 지역 묶음, 지역 클릭은 개별 핀으로 시작한다.
- 카테고리는 선택 시 개별 핀을 표시한다. 이후 검색어 없이 초기 축척까지 축소하면 카테고리를 `전체`로 해제하고 현재 viewport의 첫 페이지를 재조회한다. 검색어가 있거나 상세 선택 중이면 이 자동 전환을 하지 않는다.
- 지역 묶음 복원 시 현재 중심을 유지한다. 최초 영역으로 이동하는 것은 명시적 초기화 때만 수행한다.
- 지도 사용자 조작 시작 시 목록 패널을 최소 높이로 축소한다. 상세가 열려 있으면 상세 패널을 축소하되 선택은 유지한다. 기존 핀·목록은 자동 재조회하지 않는다.
- 지도 드래그가 끝나며 발생한 click으로 핀을 다시 선택하거나 상세를 다시 펼치지 않는다. 이후 의도적인 클릭·키보드 선택은 정상 처리한다.
- 지역 선택 후 최초 사용자 이동 시 지역 조건을 해제한다. 이동 전 카테고리 적용은 선택 지역 범위를 사용하고, 이동 후 조건 변경은 현재 viewport를 사용한다.

### 재검색·검색 연결

- `현재 위치에서 검색`은 위치 아이콘을 포함한 Figma 버튼을 사용한다. 카테고리와 무관하게 사용자 이동 후 마지막 조회 영역과 현재 영역이 다르면 표시한다. 검색어·카테고리·정렬은 유지하고 현재 viewport로 조회한다.
- 최초 로딩, 지역 클릭, 결과 fit 및 복원으로는 버튼을 표시하지 않는다. 요청 시작 즉시 숨기며 조건·조회 영역을 고정한다.
- 검색창은 기존 `/search`로 이동한다. 지도 진입 맥락과 적용 검색어를 전달하고, 검색 실행 시 `/map`으로 돌아와 카테고리를 유지한 검색을 적용한다. 일반 검색 진입 동작은 바꾸지 않는다.
- 경로 문자열은 ROUTES를 재사용한다. 지도 복귀용 route state는 유효성을 검사하며 누락·잘못된 state는 일반 검색으로 처리한다. 새로운 전역 URL 규약은 추가하지 않는다.
- 검색 입력 X는 입력값을 비운다. 지도에 적용된 검색어를 해제하는 동작은 현재 viewport를 유지한 첫 페이지 재조회로 연결한다. 단순 입력 draft 변경과 적용 조건 변경을 구분한다.
- 검색 결과 1개는 해당 식당으로 이동하고, 여러 개는 전체 결과가 보이게 fit한다. 결과가 없으면 현재 카메라를 유지한다.
- 카테고리 재선택은 해당 필터를 해제한다. 카테고리·정렬·검색 변경은 목록 스크롤, 기존 결과와 핀을 초기화하고 첫 페이지를 조회한다.
- 정렬만 바꾸더라도 사용자가 이동한 현재 viewport로 요청한다. 서버 querySessionId는 검색·카테고리뿐 아니라 요청 bounds 네 값까지 동일하고 만료되지 않았을 때만 재사용한다. 로딩으로 정렬 trigger가 사라졌다면 결과 표시 후 포커스를 복원한다.
- 조회마다 식별자를 부여하여 최신 조건의 결과만 반영한다. 조건 변경 전 추가 조회 결과도 폐기한다. 동일 다음 페이지 중복 요청 및 중복 식당 추가를 막는다.
- 조회 도중 사용자가 지도를 이동하면 성공 응답 시 요청 당시 카메라로 복귀한다. 검색 결과의 1개 이동/여러 개 fit은 그 다음 적용한다. 실패 시 현재 지도를 강제 이동하지 않는다.
- 실제 데이터 계약이 지원하면 최초 10개와 다음 10개를 조회한다. 지도 핀은 로드된 목록과 동일한 결과를 사용한다. 계약 미지원 시 실제 페이지네이션으로 주장하지 않는다.
- 추가 조회는 공통 `useInfiniteScrollTrigger`로 보이는 목록 하단에서 자동 실행한다. 접힌/숨겨진 패널, 로딩, 실패, 마지막 페이지에는 자동 실행하지 않는다. 추가 조회 실패는 기존 결과를 유지하고 명시적 재시도만 허용한다.
- 첫 페이지 성공 결과가 있으면 요청 중 접힌 패널도 일반 높이로 다시 연다. 지역 0건/조건 0건 분기는 아래 정책을 유지한다.

### 현재 구현의 UI 상태와 재시도

| 상황                         | 화면 및 동작                                                                                                                                          |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| 지도 SDK 로딩                | 지도 중앙 스피너, 접근 가능한 로딩 안내                                                                                                               |
| 지도 실패                    | 검색창·분류를 유지하고 목록·상세를 숨긴 지도 영역 중앙에 `지도를 불러오지 못했어요.` 및 `다시 시도하기`; 페이지 재로드로 SDK 재시도                   |
| 목록 최초·재조회 로딩        | 이전 목록·핀 제거, 지도·목록 영역의 로딩 스피너                                                                                                       |
| 목록 최초·재조회 실패        | 지도·조건을 유지하고 오류 시트를 일반 높이로 연다. 제목·정렬 대신 오류 안내와 동일 요청 재시도를 제공하며, 요청 중 접혔어도 실패 시 다시 연다.        |
| 추가 조회 실패               | 기존 목록·핀을 유지하고 목록 하단에 오류 안내·다음 페이지 재시도를 제공한다.                                                                          |
| 영역 재검색 결과 없음        | 지도 유지, 핀 제거, 목록 시트는 최소 높이로 유지하고 확장하지 않는다. `이 지역에는 아직 등록된 맛집이 없어요.` 토스트 1회                             |
| 검색·카테고리 조건 결과 없음 | 조건 유지, 핀 제거, `조건에 맞는 맛집이 없어요.` 토스트 1회. 빈 상태와 예약 요청 버튼이 있는 시트를 일반 높이로 자동 열며 사용자가 접고 펼칠 수 있다. |
| 상세 조회 실패               | 상세 닫기, 직전 지도·목록 복원, `식당 정보를 불러오지 못했어요.` 토스트; 재선택으로 재시도                                                            |

- 빈 결과 분기는 요청 원인으로 정한다. 재검색 버튼은 지역 안내, 검색·카테고리 변경은 조건 안내를 사용한다. 정렬·추가 조회는 현재 결과 집합의 빈 상태 종류를 유지한다.
- 빈 결과 문구는 `HASHI-PLAN/02_PRODUCT_SPEC/MAP/MAP_MAIN/MAP_MAIN.md` 4.5를 따른다. 지역 재검색 0건은 접힌 핸들을 유지하고, 검색·필터 0건은 빈 상태 시트를 자동으로 열며 사용자가 접고 펼칠 수 있다. 검색어 X와 카테고리 chip으로 조건을 변경하여 결과가 돌아오면 일반 높이로 다시 연다. API 오류는 빈 결과로 취급하지 않고 오류·재시도 시트를 유지한다.
- 토스트는 렌더링마다 반복하지 않고 최신 요청의 결과 이벤트마다 1회 표시한다. 오래된 응답은 토스트도 표시하지 않는다.
- 공통 토스트·버튼·아이콘을 재사용한다. 문구와 요청 재시도 책임은 페이지에 둔다. 스피너는 reduced-motion과 보조기기 안내를 고려한다.
- 목록 최초·재조회 로딩은 제목·정렬 없이 스피너와 상태 안내를 표시한다. 다음 페이지 로딩은 기존 목록을 유지하며 완료/실패 시 각각 결과/기존 오류 처리로 전환한다.
- 선택 식당 요약을 조회하는 동안은 시트 본문의 제목·메타·사진 대신 기존 스피너를 표시한다.

### 상세·복원 정책

- 상세 표시 중 지도 왼쪽 북마크는 닫기 X로 대체한다. 확장 상세에서도 키보드로 접근 가능한 닫기 동작을 유지한다.
- 일반 높이 상세는 지도 위 닫기를 사용하고, 확장 상세는 내부 닫기도 제공한다.
- 선택 전에 카메라·표시 모드(지역 묶음/개별 핀)·목록 시트 상태를 기록한다. X로 닫으면 이를 함께 복원하고 선택을 해제한다. 소수점 줌 구간에서도 선택 이후의 표시 모드로 다시 판단하지 않는다. 상세 상태에서 탭을 왕복해도 선택 전 표시 모드를 보존한다.
- SDK 로딩 중 선택하여 저장된 카메라가 없으면 최초 지역 영역으로 fit한다. 검색어·카테고리·정렬·조회 결과와 목록 스크롤은 유지한다. 상세 내부 탭·스크롤은 상세를 닫고 다시 열 때 복원하지 않는다.
- 상세 재진입은 기본 정보 탭에서 시작한다. 사진 모달의 포커스 복원과 확장 상세의 배경 격리는 유지한다.
- 메뉴 카드 선택은 기존 메뉴 상세 route에 `source: 'map'`을 전달한다. 메뉴 상세의 뒤로가기/다른 탭은 지도 상세의 메뉴/선택 탭으로 복귀한다. 다른 메뉴 탐색은 replace하여 메뉴 간 history 루프를 만들지 않는다. 복귀용 탭 state는 한 번 적용하고 제거하며, 이후 브라우저 뒤로가기는 최신 지도 세션 탭을 복원한다.
- 지도 상세 리뷰 진입은 최신순·5개 단위 첫 페이지를 새로 조회한다. 다른 탭에서 재진입하거나 메뉴 상세에서 리뷰 탭으로 직접 복귀해도 이전 커서 페이지를 유지하지 않는다. 탭 클릭 시 리뷰 영역 시작점으로 스크롤한다. 사진 모달 닫기는 리뷰 재진입이 아니다.
- 복원 중 새 목록 조회가 진행 중이면 선택을 유지한다. 성공 응답이 확정된 뒤 선택 식당이 결과에 없으면 상세를 닫고 직전 지도·목록 및 상세 실패 토스트를 복원한다.
- 지도·일반 상세·오늘의 식당은 `RestaurantDetailBody`로 탭 UI, 본문 배치·최소 높이, 로딩·빈 상태·목록 오류 표시를 공유한다. 매장 정보의 위치 지도도 동일하게 표시한다. 지도에는 패널·스크롤 컨테이너, 헤더 아래 고정 위치와 조회 시점·페이지 크기만 유지한다.
- 확장 상세 하단은 일반 상세의 `RestaurantBottomBar`로 저장 여부·저장 수·예약 버튼을 표시한다. 리뷰 사진은 공통 `ReviewImageViewer`를 사용하며, Dialog가 포커스 복원과 배경 스크롤 잠금을 관리한다. 탭 위 대표 사진의 지도 전용 뷰어는 유지한다.
- 예약·메뉴·저장·리뷰 작성은 `useRestaurantDetailActions`를 사용한다. 비로그인 시 기존 로그인 유도 화면으로 이동하되 `from`에 현재 location을 전달하며, 저장은 기존 컬렉션 선택창을 연다.
- 예약은 기존 식당 예약 입력 route로 이동한다. 리뷰 작성은 작성 가능한 방문 예약을 조회하고, 없으면 기존 작성 불가 안내를 표시한다. 중복 클릭·세션 변경·조회 실패 처리는 기존 공통 리뷰 작성 훅을 따른다.
- 예약·리뷰 작성에서 취소·복귀하면 기존 지도 세션의 선택 식당·탭·상세 스크롤·시트 높이를 복원한다. 이 복귀에서는 리뷰 정렬·캐시 페이지를 유지하며, 메뉴 상세 복귀나 일반 리뷰 탭 재진입의 최신순·첫 페이지 초기화 정책은 유지한다.
- 탭 이탈 또는 백그라운드 전환 시각부터 5분 미만이면 카메라·조건·로드된 결과·선택·시트 상태를 복원한다. 정확히 5분 이상이면 만료로 처리한다.
- 이탈 시점은 중복 이벤트로 연장하지 않는다. 복귀하면 만료 여부를 판정하고 다음 이탈을 새로 기록한다. 복원 중 진행 중이던 요청은 성공 결과처럼 저장하지 않는다.
- 일반 세션은 앱 메모리에 보관한다. 외부 로그인 왕복만 위 일회용 체크포인트를 사용하며 일반 새로고침·새 브라우저 탭 간 지속 보존은 범위가 아니다. 토큰·개인정보를 새 저장소에 넣지 않는다.
- 활성 지도 탭 재선택은 즉시 조건·결과·선택·세션을 초기화하고 최초 지역 묶음으로 돌아간다. 다른 탭에서 지도 진입은 일반 복원 정책을 따른다.
- 최신 기획 `MAP_MAIN` 4.6과 확정 답변에 따라 확대 상태의 왼쪽 화살표(`전체 지역 보기`)는 검색어·카테고리·선택 지역·정렬을 초기화하고 최초 지역별 클러스터로 돌아간다. 카메라는 서버의 최초 범위로 복귀하고 목록은 일반 높이로 돌아간다.
- 명시적 초기화 시 이전 선택·상세 상태와 외부 로그인 복원 체크포인트도 폐기해 초기화 전 상태가 다시 복원되지 않도록 한다.

### 동작 검증 기준

- 단위 테스트: 초기 최소 줌/+1과 소수 구간, 카테고리 해제/검색 예외, 초기 최소 줌 유지, 요청 원인별 빈 상태, 마지막 응답만 반영, 자동 추가 조회 및 동일 페이지 중복 요청 방지.
- 세션 테스트: 5분 미만/정확히 5분/이후, 연속 이탈 이벤트, 탭 재선택 초기화, 검색 복귀와 일반 검색 회귀.
- 컴포넌트 테스트: 재검색 버튼 조건, 각 오류 재시도, 토스트 중복 방지, 상세 X/북마크 교체, 포커스 복원, 지도 조작 시 패널 축소.
- 상세 복원 회귀: SDK 로딩 중 선택→로드 완료→닫기의 초기 영역 복귀, 소수점 줌에서 지역 묶음/개별 핀 각각의 표시 모드 복원 및 상세 상태의 탭 왕복. 라우팅 테스트는 Maps 환경변수를 stub하고 외부 SDK를 mock하여 로컬 설정과 네트워크에 의존하지 않는다.
- E2E: 지역 선택→축소 복원, 카테고리 상태의 축소, 검색 0/1/다수 결과, 상세 닫기 카메라 복원, 탭 복귀, 모바일 패널/지도 드래그 분리, Google 로고·저작권 가림 여부.
- `pnpm --filter @hashi/client lint`, `typecheck`, `build`, 관련 단위 테스트 및 지도·검색 E2E, `git diff --check`를 실행한다. 이 목록은 실행 예정이지 통과 기록이 아니다.
- API 계약 미지원과 실제 브라우저에서 검증하지 못한 항목은 완료 보고에서 별도 표기한다. UI 테스트 통과를 실제 API 연동 완료로 표현하지 않는다.

## Purpose / Route

- `/map` (`ROUTES.map`), public, lazy page under BottomNavigationLayout. No new guard, redirect or query parameter.
- Inspect server-provided Tokyo restaurants using area markers, category/search filters, a draggable list and selected restaurant details.
- 디자인 기준과 확정 범위는 위 HASHI-265 절을 따른다. 컬렉션 자체의 요구사항은 `../saved/CollectionApi.spec.md`를 따른다.

## Data Dependencies

- Google Maps via @vis.gl/react-google-maps, using VITE_GOOGLE_MAPS_API_KEY and VITE_GOOGLE_MAPS_MAP_ID. No keys in source. Missing configuration, SDK/network timeout and authentication failure show a retry action (page reload, because SDK initialization is singleton).
- Public `GET /api/v1/restaurants/map/regions`: initialBounds, supportedBounds/span limits, region IDs/counts/clusterPosition/cameraBounds. Camera mounts after configuration succeeds; configuration failure displays retry with no sample fallback. The former `503 / RESTAURANT-017` configuration failure was resolved; nine regions returned successfully on 2026-10-21.
- Public `GET /api/v1/restaurants/map`: new BBOX/filter request, existing querySessionId+sort request, or opaque cursor-only next request; these modes are exclusive. Server order is retained, up to 10 per page, duplicate restaurant IDs are merged. Keyword fit uses the response's full searchResult bounds, not just loaded cards.
- `queries/mapQueryKeys.ts` separates region/location/finite/infinite keys. Explicit query versions isolate repeated requests; requests forward AbortSignal and no-store. SDK, region configuration and restaurant-list errors remain separate UI states.
- `GET /api/v1/restaurants/{id}/map-location` refreshes the selected coordinate. Expired validUntil removes coordinates and their third-party attributions together; resuming from background rechecks validity. Sources appear separately from Google attribution. Missing/unavailable selection closes details and restores the previous view.
- Server session 410 recovers from the last successful normalized query; 429 disables retries for 60 seconds; transient 5xx gets one bounded retry. Configuration 014/017 does not retry automatically. Final 503 retains prior successful results with an explicit same-request retry. 016 prompts a narrower range/filter rather than silently changing conditions. Server expiry is separate from the five-minute UI memory snapshot.
- HASHI-228 summary/store/menu/review API functions, query keys and view models are reused. Summary loads on selection; expanded information/menu/review load on demand. Hero images are capped at 10. Card photos have no three-photo truncation.
- Public `GET /api/v1/restaurants/{id}/photos` supplies `ALL/REPRESENTATIVE/MENU/REVIEW`, server-owned 20-item pages, opaque `cursor`, `counts`, `totalCount`, `photos`, `hasNext` and `nextCursor`. No `size` is sent. Reuse `features/restaurantDetail`'s adapter, count/finite key and filter/revision/infinite key, `useRestaurantPhotos` and photo UI. Count reads start for a valid selection; gallery reads require the expanded photo tab. Summary photos are not used as the full gallery.
- Photo filter changes clear the prior pages/cursor and reset panel scroll. Preserve server ordering/counts and deduplicate repeated `photoId` associations across mutable pages. READY assets use derivative URL/dimensions; legacy URL is allowed only without an asset, unknown dimensions use the image's natural ratio, unavailable assets use fallback slots. Network/5xx retries once; 4xx does not auto-retry. Initial failures show a gallery retry; next-page failures keep existing photos. The viewer uses the same filtered pages and HDS Dialog stack so Escape closes only the top viewer and restores thumbnail focus.
- Batch save-count reads are public; personal saved-state reads require an authenticated session and auth-versioned keys. Results join by restaurant ID; absent counts are not fabricated as zero. Saved-list/save actions reuse the collection feature; reservation uses the existing authenticated restaurant reservation route.
- No client Places lookup or geolocation is introduced. Region names/IDs/counts are supplied by the server, not Japanese administrative codes or automatic marker clustering.

## Layout / Accessibility

- OS 상태 바를 그리지 않고 safe-area와 하단 내비게이션을 고려한다. 패널 높이는 실제 사용 가능한 지도 영역에 맞춘다.
- 결과가 있는 목록은 짧은 화면에서도 지도를 탐색할 공간을 남기도록 일반 높이를 줄인다. 일반·최대 확장 단계를 구분하고, 핸들로 확장·복귀할 수 있다. 빈 상태의 높이 정책은 유지한다.
- 확장 상세는 하단 액션 위의 앱 영역을 채우며 배경과 목록을 격리한다. 닫으면 이전 지도·목록과 포커스를 복원한다.
- 제목과 탭은 상세 패널 안에서 고정하고 본문은 하나의 세로 스크롤 영역을 사용한다. 핸들에서 시작한 드래그만 패널 높이를 바꾸고 본문 제스처는 스크롤한다.
- 핀·필터·지도 액션은 키보드로 조작할 수 있고 선택 상태를 전달한다. 지도 출처 표시와 Google 저작권을 가리지 않는다.

## Component Mapping / Public API

- HDS DragPanel (HASHI-214), Dialog, SearchBar, IconButton, Button, Thumbnail, Tabs, Carousel. MapToolbar owns the icon-bearing category buttons.
- Normal panels stay nonmodal. Expanded details and photos use HDS Dialog for focus containment and background isolation.
- Reuse HDS icons and app ComingSoonDialog. RestaurantDetailTemplate is not used because it owns window scrolling and photo API queries.
- Page-local toolbar, map viewport, cards, list, detail and photo viewer; the app owns map-specific interaction and API state.
- Map photos used by tests live under the page’s test fixtures. Static map backgrounds are not rendered. Restaurant photos come from READY image projections (legacy URLs only when projections are absent). Marker glyphs, CTA icon and area tail are imported from @hashi/hds-icons.

## File Responsibilities

- `MapPage.tsx`: composes toolbar, viewport, list/detail panels and dialogs.
- `api/`: page-local GET functions, exclusive request serialization and runtime response adapters; no React or query state.
- `queries/`: key factories/options and cursor-based infinite query; `hooks/useMapPageState.ts` coordinates conditions, server sessions, coordinate expiry, selection and camera requests.
- `hooks/useMapRestaurantDetail.ts`: existing feature summary/store/menu/photo/review queries and detail UI state. Cached summary/store errors wait for an in-flight or paused re-selection retry to settle before closing details. `hooks/useMapRestaurantSaves.ts` enriches loaded records with batch read-only counts/personal state.
- `hooks/useMapSession.ts`, `utils/mapSession.ts`: memory snapshots and expiry. `features/mapSearch` validates the contract shared with SearchPage.
- `MapStatusView.tsx`, `MapSearchAreaButton.tsx`: presentation-only state UI and viewport-search CTA. Figma loading/error SVGs use shared assets; marker icons remain HDS icons.
- `__tests__/mapApiFixtures.ts` and its image fixtures provide deterministic responses and photos for tests.
- `utils/layoutMapAreaLabels.ts`: screen-space region label offsets using map zoom; never changes geographic anchors.
- `components/MapViewport.tsx`: SDK provider, loading/failure state, geographic markers and explicit viewport search. Google attribution stays above the sheet because map height excludes the panel.
- `hooks/useGoogleMapCamera.ts`: initial/reset overview, area selection and selected restaurant camera movement without recreating the map on filter/panel changes.
- `components/MapAreaMarker.tsx`, `components/MapRestaurantMarker.tsx`: area and restaurant selection UI.
- `components/MapRestaurantMeta.tsx`, `components/MapRestaurantImages.tsx`, `components/MapSaveAction.tsx`: page-local parts shared by cards and details. Details do not import parts through the card module.
- `@hashi/hds-icons` exports RestaurantCategoryIcon, CafeCategoryIcon, BarCategoryIcon, MapViewIcon and MapPinTailIcon: original reusable vector artwork only. The app supplies size/color/disabled styling; routing, selection and domain data remain app-local.

- 지도 북마크 목록의 컬렉션 선택은 `/map`을 유지하며 동일 지도 안의 컬렉션 상세 패널로 전환한다. 지도 탭을 활성화하며, 왼쪽 X를 누르면 컬렉션 목록 패널로 복귀한다.
- 컬렉션 상세는 기존 제목·설명, 저장 아이콘·필터별 전체 개수, 정렬·분류 드롭다운을 재사용한다. 일반 지도의 검색·분류·북마크·지역 복귀 버튼은 상세 모드에 표시하지 않는다.

## Verification

- 필터 선택·재선택 해제, 검색 왕복, 정렬·페이지네이션과 최신 요청만 반영되는지 확인한다.
- 지역 재검색 0건의 토스트·접힘 유지, 검색·필터 0건의 토스트·빈 상태 자동 열림과 접기·펼치기, 빈 결과의 핀 제거를 검증한다. 예약 요청의 인증 분기와 조회 실패의 오류 시트·동일 조건 재시도를 확인한다.
- 503의 이전 결과 유지, 추가 조회 실패·재시도, 세션 만료·복원과 지도 상세·사진의 포커스 복귀를 기존 테스트로 확인한다.
- 디자인은 Figma와 브라우저로 대조하며, 색상·간격·SVG 치수만 고정하는 테스트는 추가하지 않는다.
- 아이콘 변경 시 HDS Icons lint·typecheck·build와 소비 앱의 타입·빌드 검증을 실행한다. 실제 SDK·서버 연결 확인과 테스트 대역 검증 결과는 구분해 보고한다.

## 대표 페이지 SEO (HASHI-152, 2026-12-01)

- 기존 공개 `/map` 경로·레이아웃·인증·지도 API·필터·복원 동작을 유지한다.
- `/map` 대표 안내만 `index, follow`로 색인하며 canonical·Open Graph·CollectionPage와 sitemap/정적 HTML을 생성한다.
- 프리렌더 snapshot은 도쿄 탐색 안내, 홈과 식당 검색 링크만 포함한다. 개인 컬렉션·검색 세션·SDK 좌표·validUntil을 직렬화하지 않는다.
- 카드 제목은 실제 `/restaurants/{id}` anchor를 제공한다. 일반 클릭/Enter는 기존 상세 패널을 열며 수정 키 클릭·새 탭·링크 복사는 브라우저 기본 동작을 유지한다. 저장·사진 버튼은 독립적이다.
- Verification: SEO artifact/route coverage, 지도 대표 metadata, 카드 링크·일반 선택·수정 키·독립 저장, 기존 지도 API/화면/E2E 회귀를 확인한다.

## 리뷰 차단·신고

- HASHI-262·263에서 공통 리뷰 목록의 더보기 메뉴, 차단 확인 모달, 리뷰 신고 화면을 연결한다. 비회원이 액션을 선택하면 로그인 유도 바텀시트를 사용한다.
- 로그인 복귀 경로에 `reviewRestaurantId`를 포함한다. 지도는 로그인 직전 저장한 지도 세션이 5분 안에 복원되면 선택한 식당의 리뷰 탭을 다시 연다. 차단·신고 요청은 자동으로 전송하지 않는다.
- 더보기 메뉴 아래 공간이 부족하면 위로 표시해 고정 액션 바와 겹치지 않게 한다. 차단 확인 모달은 서로의 게시글·리뷰를 볼 수 없으며 차단 후 해제할 수 없다고 안내한다.
- `GET /api/v1/restaurants/{restaurantId}/reviews`의 `mine`이면 더보기 메뉴를 숨기고, `reported`이면 신고 선택 시 토스트를 표시한다. 리뷰·사진 조회 캐시는 인증 세션별로 분리한다.
- `POST /api/v1/reviews/{reviewId}/author-blocks`가 성공하면 같은 식당의 모든 정렬 목록에서 `hiddenReviewIds`를 제거한다. 다른 식당의 리뷰와 사진 탭 캐시를 초기화해 다음 조회에서 서버의 양방향 차단 필터를 적용한다.
- 지도에서 신고 화면을 열었다가 뒤로가기 또는 접수 완료로 돌아오면 같은 식당의 상세 패널 높이, 리뷰 탭, 정렬과 스크롤 위치를 복원한다. `MapPage.test.tsx`에서 지도와 신고 화면을 연결해 검증한다.
