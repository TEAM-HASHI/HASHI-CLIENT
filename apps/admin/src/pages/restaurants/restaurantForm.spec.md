# Restaurant Form Spec

Jira: HASHI-211

## Purpose

관리자 식당 등록·수정 폼의 입력 검증과 API 요청 변환을 관리한다.

## Hashtags

- 기준: HASHI-PLAN `02_PRODUCT_SPEC/RESTAURANT/RESTAURANT_SEARCH/RESTAURANT_SEARCH.md` §4.5.
- 등록 및 해시태그 교체 시 1~3개를 허용한다. 수정에서 교체하지 않으면 기존 값을 보존한다.
- 쉼표로 분리하고 각 항목 양끝 공백을 제거한다. 빈 항목은 제외한다.
- 각 항목은 20자 이하의 한글·영문·숫자로 입력하며 `#`, 내부 공백, 이모지는 허용하지 않는다.
- 대소문자를 구분하지 않고 중복을 거부한다.
- API payload는 trim한 원문 표기를 유지하며 `#`를 붙이지 않는다.
- 오류 시 폼 제출을 막고 입력 제한을 안내한다.

## Images

- 등록 시 `imageAssetIds`에는 READY인 신규 식당 이미지 ID만 넣는다. 수정 시 전체 교체를 켜면 `heroImages`의 기존 `restaurantImageId`와 신규 `imageAssetId`를 `images`에 표시 순서대로 보낸다.
- 미리보기는 기존 항목의 `legacyUrl` 또는 `image.defaultSource.url`, 선택한 파일의 로컬 URL을 사용한다. `imageUrls`와 `heroImages`는 길이가 다를 수 있어 인덱스로 연결하지 않는다.
- 메뉴 전체 교체를 켜면 기존 `menuId`와 READY `listImage.assetId`를 유지한다. 이미지를 새로 올리면 그 ID로 교체한다. 저장된 이미지 ID가 없거나 READY가 아니면 관리자가 사진을 교체하거나 명시적으로 제거해야 한다.
- 업로드가 끝날 때까지 메뉴를 편집해도 입력을 보존한다. 다른 메뉴를 삭제해도 완료 결과를 원래 행에 반영한다.

## Verification

- `restaurantForm.test.ts`: 최대 개수·길이, 허용 문자, 중복, 정상 payload 검증.
- `RestaurantsPage.test.tsx`에서 재조회, 미리보기, 기존·신규 식당 이미지 정렬·삭제, 메뉴 교체와 저장 차단을 검증한다.
