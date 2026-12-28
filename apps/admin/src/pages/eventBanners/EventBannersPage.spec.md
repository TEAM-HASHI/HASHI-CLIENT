# 이벤트 배너 관리 (HASHI-276)

- 관리자 전용 `/admin/event-banners`. HASHI-SERVER #358의 `docs/support/event-banners.md` 기준이다.
- 마이페이지에 표시되는 이미지와 선택적 이동 주소를 관리한다. 영구 삭제·대체 텍스트 저장·노출 기간은 서버가 지원하지 않는다.

## Data Dependencies

- `GET /api/v1/admin/event-banners?page=0&size=20`을 페이지별 `bannerKeys.list(page)`로 조회한다. 활성 배너가 먼저 오므로 첫 페이지로 전체 노출 순서를 계산한다. 로딩, 빈 목록, 오류 및 재시도를 제공한다.
- 수정 창을 열면 해당 배너의 상세를 다시 조회한다. 첫 상세 조회가 실패하면 저장을 열지 않고 재시도를 제공한다. 편집을 시작한 뒤 재조회가 실패해도 입력한 링크와 교체 이미지를 유지한다.
- 공지와 동일하게 NOTICE 용도로 JPG/PNG/WebP 10 MiB 이하를 업로드한다. READY 상태의 imageAssetId와 선택적 http(s) linkUrl을 POST(신규 비활성) 또는 PUT /{id}(수정)으로 보낸다.
- PUT 또는 DELETE /{id}/activation으로 노출을 시작하거나 중단한다. 최대 5개, 마지막 1개는 내릴 수 없다.
- PUT /active-order로 활성 ID 전체를 보낸다. 처리 중 추가 변경을 막는다. 충돌 시에도 전체 목록을 무효화하고 서버 순서를 다시 읽는다.

## Verification

- 빈 목록·입력 제한·등록·주소 변경·최소/최대 활성 수·정렬·동시 수정 거절을 모의 API로 검증한다.
- 개발 서버에서 실제 이미지를 등록하고 앱 노출을 확인하는 작업은 별도 QA로 진행한다.
