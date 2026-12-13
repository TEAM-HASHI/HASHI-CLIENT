# ReviewNewPage Spec

## Purpose

- 실제 방문이 확인된 사용자가 식당 리뷰를 작성하는 페이지를 제공한다.
- Figma `REVIEW-WRITE` 화면의 작성 흐름을 페이지 단위로 조립한다.

## Layout

- 앱 모바일 프레임 기준으로 부모 viewport 너비를 따르며, 내부 영역은 고정 `max-width: 393px`에 의존하지 않는다.
- 상단에는 `ReviewHeader`를 fixed top 영역으로 노출하고, 본문 form은 header 높이만큼 top padding을 둔다.
- 페이지와 form 내부 영역은 `min-w-0`, `overflow-x-hidden`을 사용해 작은 viewport에서도 가로 overflow가 생기지 않게 한다.
- 본문은 다음 순서로 배치한다.
  - `ReviewReservationSummary`
  - `InputReviewRate`
  - `InputReviewKeyword`
  - `InputReviewMain`
  - `ReviewSubmitBar`
- 예약 요약은 작성 폼 밀도로 렌더링해 92px 썸네일 위아래에 각각 20px 여백을 둔다.
- 별점 버튼은 36px 정사각형이며 버튼 사이 간격은 10px이다.
- 사진 첨부 영역은 높이 130px, 리뷰 textarea는 최소 높이 230px와 내부 여백 20px를 유지한다.
- 저장 영역은 좌우 20px, 위 45px, 아래 48px 여백과 높이 42px 버튼을 사용한다.

## Data Dependencies

- 리뷰 작성 페이지는 URL search param `reservationId`를 기준으로 `GET /api/v1/reviews/context`를 호출한다.
- `reservationId`가 없거나 양의 10진 정수 문자열이 아니면 API를 호출하지 않고 잘못된 진입 상태를 표시한다.
- context 응답의 식당명, 썸네일, 방문 일시, 방문 인원으로 예약 요약을 표시한다.
- context 응답의 `reviewKeywordOptions`를 키워드 선택지로 사용하고 선택된 `code`를 form 상태에 보관한다.
- 알려진 keyword `code`를 review feature의 HDS icon과 매핑하며, code가 없을 때는 정식 API label로 아이콘을 보완한다.
- `GOOD_FOR_SOLO_DINING` / `혼밥하기 좋아요`는 `SoloIcon`으로 표시하고, 선택 시 서버가 제공한 code를 그대로 제출한다.
- context 조회 중에는 로딩 상태를, 조회 실패 또는 빈 응답에는 오류 상태를 표시한다.
- `reviewable`이 `true`인 예약만 리뷰를 제출할 수 있다.
- 사진 파일은 `image/jpeg`, `image/png`, `image/webp`만 허용하고 제출 전까지 원본 `File[]` 상태로 보관한다.
- 저장 시 파일마다 `POST /api/v1/media/assets`에 용도 `REVIEW`, MIME 타입과 바이트 크기를 전달한다.
- 발급된 URL, 메서드, 필수 헤더로 파일을 직접 전송한 후 완료를 알린다. 처리 중이면 상태를 다시 조회한다.
- 모든 사진이 READY가 되면 선택 순서대로 `imageAssetIds`에 담아 `POST /api/v1/reviews`로 전송한다. 사진이 없으면 빈 배열을 보낸다.
- 한 파일이라도 실패하면 리뷰를 저장하지 않는다. 사용자가 다시 저장하면 같은 파일의 READY 자산 ID를 재사용하고 나머지 파일만 업로드한다.
- 리뷰 저장 시 서버가 자산을 찾지 못하거나 만료·상태·연결 오류를 반환하면 해당 제출에 사용한 신규 자산 ID를 버린다.
- 페이지 이탈, 예약 또는 로그인 세션 변경 시 진행 중인 업로드를 취소한다.
- 리뷰 작성 성공 후 작성 context cache는 재사용되지 않도록 refetch 없이 무효화한다.
- 리뷰 작성 성공 후 내 리뷰 개수, 내 리뷰 목록, 식당 상세, 작성 가능 예약 목록 cache를 무효화한다. 식당 ID가 있으면 해당 식당의 사진 목록과 사진 개수 cache도 함께 무효화한다. 개발 목데이터 자체에 새 사진을 추가하거나 실제 API가 연결되었다고 가정하지 않는다.

## Interaction

- 리뷰 작성 페이지 진입 경로는 식당 상세 페이지의 리뷰쓰기 CTA, 마이의 마이 리뷰, 내 예약 총 3가지이다.
- 뒤로가기를 누르면 특정 고정 URL이나 홈으로 이동하지 않고 브라우저 히스토리의 이전 주소로 복귀한다.
- 별점은 1점부터 5점까지 정수로 선택한다.
- 키워드는 최소 1개, 최대 3개까지 선택한다.
- 리뷰 본문은 최소 10자, 최대 1000자까지 유효하다.
- 본문은 1000자에 도달하면 이후 입력을 받지 않는다. 붙여넣기도 최대 1000자까지만 반영하며, 삭제나 선택 영역 교체는 허용한다.
- 사진은 선택 입력이며 `image/jpeg`, `image/png`, `image/webp`, 최대 10장, 장당 5MB 이하일 때 유효하다.
- 지원하지 않는 MIME 타입의 사진은 프론트에서 먼저 거절하고, 파일 상태에 추가하지 않으며 에러 메시지를 표시한다.
- 장당 5MB를 초과한 사진은 프론트에서 먼저 거절하고, 파일 상태에 추가하지 않으며 에러 메시지를 표시한다.
- 남은 슬롯보다 많은 사진을 선택하면 최대 10장까지만 파일 상태에 추가하고, 초과 에러 메시지를 표시한다.
- 선택된 사진이 10장이 되면 사진 추가 버튼을 비활성화한다.
- 사진을 선택하면 이미지 미리보기를 가로 스크롤 목록으로 표시한다.
- 선택된 사진 미리보기의 삭제 버튼을 누르면 해당 사진을 파일 상태에서 제거한다.
- 저장하기 버튼은 필수 입력값과 사진 제한이 모두 유효하고, 예약이 리뷰 작성 가능하며, 제출 중이 아닐 때만 활성화한다.
- 최초 진입처럼 필수 입력값이 비어 있는 상태에서는 저장하기 버튼을 비활성화하고 필드 오류를 선제 노출하지 않는다.
- 본문이 1000자이면 유효한 입력으로 취급하며, 다른 필수 조건을 만족하면 저장하기 버튼을 활성화한다.
- 리뷰 제출 중에는 저장 버튼에 로딩 상태를 표시하고 입력과 사진 변경을 막는다.
- 리뷰 작성 성공 시 응답의 `reviewId`로 `/reviews/:reviewId` 상세 페이지에 이동한다.
- 이미지 업로드 또는 리뷰 작성 실패 시 상세 페이지로 이동하지 않고 재시도 가능한 오류 메시지를 표시한다.

## API Integration Map

| Action             | Endpoint                                         | Input                                                                 | Success                                                                                                 | Failure                            |
| ------------------ | ------------------------------------------------ | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| 작성 context 조회  | `GET /api/v1/reviews/context?reservationId={id}` | 양의 정수 예약 ID                                                     | 예약/식당/키워드 렌더링                                                                                 | 작성 화면 오류 상태                |
| 파일별 업로드 발급 | `POST /api/v1/media/assets`                      | `purpose: REVIEW`, `files[]`                                          | 업로드 지시 수신                                                                                        | 리뷰 POST 중단                     |
| 파일 업로드        | 각 `uploadUrl`                                   | 원본 파일 및 필수 헤더, 인증 정보 제외                                | 업로드 완료 요청                                                                                        | 실패한 파일 재시도                 |
| 업로드 완료        | `POST /api/v1/media/assets/complete`             | `assetIds`                                                            | READY 또는 처리 중                                                                                      | 리뷰 POST 중단                     |
| 처리 상태 조회     | `GET /api/v1/media/assets`                       | `assetIds`                                                            | READY 확인                                                                                              | 실패, 만료, 시간 초과 시 저장 중단 |
| 리뷰 작성          | `POST /api/v1/reviews`                           | `reservationId`, `rating`, `keywordCodes`, `content`, `imageAssetIds` | `/reviews/:reviewId` 이동, 작성 context/내 리뷰 개수/내 리뷰 목록/식당 상세/작성 가능 예약 cache 무효화 | 현재 화면 유지 및 오류 표시        |

## State And Structure

- `ReviewNewPage`는 route page로서 레이아웃 조립, 뒤로가기 navigation, feature component/hook 연결만 담당한다.
- 리뷰 작성/수정에서 재사용 가능한 form 상태와 submit 가능 여부는 `features/review/hooks/useReviewForm.ts`에서 관리한다.
- 리뷰 본문 길이, 사진 개수, 사진 용량 같은 순수 검증 기준은 리뷰 작성/수정 플로우에서 함께 쓰는 규칙이므로 `features/review/utils/reviewValidation.ts`에 둔다.
- 리뷰 입력 제한값과 에러 문구는 리뷰 작성/수정 플로우에서 함께 쓰는 규칙이므로 `features/review/constants`에 둔다.
- 리뷰 입력 UI 컴포넌트는 리뷰 작성/수정에서 재사용 가능하므로 `features/review/components`에서 가져온다.
- 자체 상호작용이나 public variant를 가진 feature component는 component test를 유지하고, 페이지의 제출·조회·navigation 조립은 page test에서 검증한다.

## Non-goals

- 리뷰 수정 API와 리뷰 작성 완료 포인트 안내 UI는 이번 범위에 포함하지 않는다.

## Verification

- `corepack pnpm --filter @hashi/client exec vitest run src/pages/reviewNew/ReviewNewPage.test.tsx src/features/review/components/inputReviewRate/InputReviewRate.test.tsx src/features/review/components/inputReviewMain/InputReviewMain.test.tsx src/features/review/components/reviewReservationSummary/ReviewReservationSummary.test.tsx src/features/review/components/reviewSubmitBar/ReviewSubmitBar.test.tsx`
- `corepack pnpm --filter @hashi/client lint`
- `corepack pnpm --filter @hashi/client typecheck`
- `corepack pnpm --filter @hashi/client test`
- `corepack pnpm --filter @hashi/client build`
