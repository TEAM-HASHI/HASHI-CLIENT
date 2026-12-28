# useAdminImageUpload Spec

## Behavior

- JPEG·PNG·WebP, 5MB 이하의 이미지를 최대 3개씩 업로드한다.
- `remove(id)`는 화면에서 항목을 제거하고 해당 요청을 중단한다. 이미 시작된 서버 처리는 취소를 보장하지 않지만, 늦은 응답은 폼이나 목록에 다시 반영되지 않는다.
- 대기 중 제거한 항목은 전송하지 않는다. 화면을 벗어나 unmount되면 진행 중 요청을 중단한다.
- 전송 후 변환 상태가 `READY`인 이미지의 `assetId`만 폼에 반영한다.
- 실패한 항목은 재시도할 수 있고 성공 시 `onUploaded`를 한 번 호출한다.
- 성공·제거·unmount 시 사용한 미리보기 URL을 해제한다.

## Verification

- `useAdminImageUpload.test.tsx`: 파일 검증, 정상 업로드, 업로드 중 제거·unmount 후 지연 응답 무시, 실패 후 재시도.
- `AdminImageUploader.test.tsx`: 파일 선택, 미리보기 비율, 이미지 순서·삭제 조작.
