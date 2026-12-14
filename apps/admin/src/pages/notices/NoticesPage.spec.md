# Admin Notices

- 인증된 관리자만 `/admin/notices`, `/admin/notices/new`, `/admin/notices/:noticeId`에 접근한다.
- 목록은 관리자 API의 0-based page, size=20을 사용한다. 작성·수정은 독립 페이지이고 게시·삭제·미저장 이탈 확인만 모달이다.
- 목록·상세·초안 작성·전체 수정(PUT)·게시·삭제 API를 연결한다. 수정 시 기존 본문의 span 서식·개행·이미지 ID와 순서를 보존한다.
- 제목은 공백만으로 작성할 수 없고 100자 이하, 본문은 서버의 문단/글머리표/번호 목록과 text/bold/href 구조를 사용한다. 전체 텍스트는 10000자 이하이다. HTML을 실행하거나 입력을 임의로 잘라내지 않는다.
- 링크는 서버 기준의 http(s) 또는 `/` 내부 경로만 허용하며 프로토콜 상대 URL, 사용자 정보, 역슬래시, 제어 문자·공백을 차단한다.
- NOTICE 이미지 asset 생성 → 지정 헤더로 storage PUT → complete → READY 확인 순으로 처리한다. 최대 10장, JPG/PNG/WebP, 장당 10MB를 기획 및 서버 `MediaAssetService`의 NOTICE 전용 한도에 맞춰 검증한다. 파일 공통 Swagger의 5MB 설명과 NOTICE 전용 한도는 구분한다.
- 선택 순서에 슬롯을 먼저 만들고 결과를 해당 슬롯에 반영한다. 업로드·처리 중 또는 실패 이미지가 남아 있으면 저장을 막는다. 실패 항목은 재시도·제거할 수 있고, 제거·페이지 이탈 시 요청과 polling을 중단하고 object URL을 해제한다. 기존 이미지 제거는 다음 저장의 ID 목록에서 제외하는 방식이며 서버가 binding을 해제한다.
- 생성 성공 후 동일 초안을 중복 생성하지 않도록 상세 URL로 replace 이동한다. 저장된 초안에 미저장 변경이 없을 때만 게시할 수 있다. 게시된 공지는 수정 저장하면 사용자 화면에 반영되며 다시 게시하지 않는다.
- 저장·게시·삭제는 낙관적으로 반영하지 않는다. 실패 시 입력·기존 데이터·게시 상태를 유지한다. 중복 제출은 ref와 pending 상태로 차단한다.
- 저장·게시 성공 시 상세 캐시 갱신 및 목록 prefix 무효화, 삭제 성공 시 상세 캐시 제거 및 목록 무효화를 수행한다. 삭제로 마지막 페이지가 사라지면 유효한 페이지로 복귀한다.
- 미저장 변경이 있는 SPA 이동·뒤로가기는 확인 후 수행한다. 브라우저 새로고침·닫기는 beforeunload 확인을 사용한다. 업로드 중 이탈은 취소할 수 있다.

## Generated Contract

`shared/api/generated/notice-openapi.ts`는 관리자 공지사항 6개 operation 및 user OpenAPI의 media asset 3개 operation과 그 참조 schema만 포함한다. 기존 식당·매거진 계약을 이번 작업에서 갱신하지 않는다.

`apps/admin/.env.openapi.local`의 `ADMIN_OPENAPI_SCHEMA_URL`, `USER_OPENAPI_SCHEMA_URL`을 설정한 뒤 `pnpm --filter @hashi/admin gen:notice-api-types`로 재생성한다. 계약의 출처는 개발 서버 OpenAPI이며 서버 코드는 본문 검증·이미지 binding 정책을 확인하는 데 사용했다.

## Verification

중요 회귀 검증: 저장 실패 시 기존 서식·첨부 순서·입력 유지, 중복 생성 방지, 게시 실패 후 동일 초안 재시도, 뒤로가기 취소, 안전하지 않은 링크 차단, storage 실패 및 업로드 처리 중 이탈 취소. 단순 CSS·아이콘 테스트는 추가하지 않는다.

## HASHI-304 공지 유형 및 푸시 API 연동

공지 유형 선택·저장·목록 배지와 게시·별도 푸시 발송을 연결한다. 기획은 2026-12-14 PM 답변, 전송 계약은 서버 PR #377의 공지 푸시 API를 따른다.

### 화면과 입력

- 저장된 초안의 게시 확인창에서 운영자가 푸시 발송을 선택한다. 기본 미선택이며, 해제하면 입력한 푸시 본문·광고성 여부와 관계없이 공지만 게시한다.
- 푸시 제목은 저장된 공지 제목을 읽기 전용으로 보여준다. 제목은 요청하지 않으며 서버가 발송 요청 시점의 공지 제목을 사용한다.
- 본문은 운영자가 직접 입력한다. 공백만 있는 입력과 UTF-16 기준 200자 초과를 막고 길이를 표시한다. 임의로 잘라내지 않는다. 광고성 여부는 기본 false이며 false도 명시적으로 전송한다.
- 게시된 공지에는 별도 ‘푸시 발송’ 버튼이 있다. 수정 저장은 자동 발송하지 않는다. 미저장 변경은 먼저 저장해야 게시·발송할 수 있다.
- 확인창을 취소했다 다시 열면 같은 편집 화면에서 본문·광고성 선택을 유지한다. 서버 초안 저장이나 새로고침 후 복원을 보장하지 않는다.
- 확인창 높이를 화면 안으로 제한하고 내부 스크롤을 제공한다. 작은 화면·입력창 확대 후에도 취소·발송 버튼에 접근할 수 있어야 한다.

### API Integration Map / Data Dependencies

| 작업                        | 계약                                                        | 화면·캐시                                                                                               |
| --------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| 목록·상세 GET               | 기존 응답의 type                                            | 유형 배지·초기 선택. 누락/null만 NOTICE fallback                                                        |
| 작성 POST·수정 PUT          | 전체 저장 본문과 type: NOTICE/EVENT/UPDATE                  | 신규 기본 NOTICE, 잘못된 유형 차단, 유형만 변경해도 dirty                                               |
| 저장 성공                   | 완전한 관리자 상세                                          | detail setQueryData, 목록 prefix invalidate, baseline 갱신                                              |
| 게시 POST /{id}/publication | 기존 body 없는 API                                          | 성공 응답 ID·PUBLISHED 확인 후 saved·detail 갱신, 목록 invalidate                                       |
| 푸시 POST /{id}/push        | body: string (필수·200자 이하), advertising: boolean (필수) | retry:false, 202/null은 요청 접수. 제목·공지 유형은 보내지 않음                                         |
| 푸시 접수                   | 202 ADMIN-222, 실제 전달은 비동기                           | ‘푸시 발송 요청이 접수되었습니다.’ 표시. 공지 내용·목록·읽음 상태는 바뀌지 않아 cache invalidation 없음 |

### 순서·실패·재시도

- 초안의 ‘게시 + 푸시’는 게시 성공 응답을 확인한 후 푸시를 요청한다. 게시 실패·응답 이상 시 푸시를 보내지 않는다.
- 게시 성공은 푸시 실패와 독립적으로 유지한다. 실패 시 게시 완료를 알리고 본문·광고성 선택을 유지하며, 같은 확인창에서 푸시 요청만 수동 재시도한다. 다시 게시하거나 초안을 만들지 않는다.
- 이미 게시된 공지의 발송은 게시 API를 호출하지 않는다. 발송 요청 중 입력·취소·저장·중복 제출을 막고, 요청 단계 사이에도 ref로 중복을 차단한다.
- 409 SUPPORT-014는 동일 공지의 1분 재요청 제한이다. 응답 시점부터 보수적으로 60초 동안 요청 버튼을 막고 남은 시간을 표시한다. 이 타이머는 편집 화면 로컬 상태라 화면 재진입 시 초기화된다. 서버의 1분 제한은 유지되며, 이때 재요청하면 SUPPORT-014를 받아 다시 대기한다. 타이머가 끝나도 자동 발송하지 않는다.
- 접수 성공 후에도 같은 편집 화면에서 60초 제한을 적용한다. 기획의 임의 예약 발송 기능은 추가하지 않는다.
- 네트워크 단절·응답 유실은 이미 접수됐을 가능성을 안내하고 60초 대기 후 운영자가 수동 판단한다. 멱등 키·결과 조회 계약이 없어 1분 이후 재요청의 중복 전달까지 보장하지 않는다. 자동 재시도는 하지 않는다.
- 409 SUPPORT-013은 미게시 상태 안내, 404는 공지 삭제/없음 안내, 그 외 HTTP 오류는 서버 메시지를 확인창에 표시한다. 전체 페이지 오류 화면으로 올리지 않는다.
- 202는 실제 FCM 전달 완료를 뜻하지 않는다. 푸시가 비활성인 환경에서도 접수될 수 있으므로 화면은 ‘발송 완료’로 표시하지 않는다.

### 계약 출처와 타입

- 서버 develop의 [공지 계약](https://github.com/TEAM-HASHI/HASHI-SERVER/blob/develop/docs/support/notices.md), AdminNoticeController, SendNoticePushRequest 및 NoticeService를 확인했다. [서버 PR #377](https://github.com/TEAM-HASHI/HASHI-SERVER/pull/377)의 발송 API와 오류 코드를 사용한다.
- 로컬 ADMIN_OPENAPI_SCHEMA_URL이 없어 gen:notice-api-types 실행은 완료하지 못했다. 생성 파일은 수동 변경하지 않으며 확인된 NoticeType·SendNoticePushBody만 API 경계에서 보완한다. 정상 schema를 확보하면 생성 타입으로 통합한다. 기존 생성본의 공지 6개 operation·media 계약은 유지한다.

### Public API

NoticePublicationDialog는 페이지 전용이며 public package export가 없다. 페이지는 open, noticeTitle, isPublished, isPending, isBlocked, error, retryAfterSeconds, onOpenChange, onPublish(push?)를 전달한다. 컴포넌트는 입력·검증·상태 표시를 소유한다. useNoticePublication은 게시→푸시 순서, 부분 성공, 오류·접수 메시지, cooldown과 동시 요청 방지를 소유하며 기존 Query mutation을 조합한다.

### 검증

- 유형 저장·이탈 확인·서식·첨부 순서·기존 게시·수정 회귀를 확인한다.
- 요청 body와 advertising false/true, 제목 미전송, 게시 전 발송 금지, 게시 실패, 부분 실패 후 발송만 재시도, 이미 게시된 공지 발송을 검증한다.
- 공백·201자·이모지 UTF-16 경계, 200자 성공, 409 60초 전후, 응답 유실, pending 중 입력·중복 요청 차단을 검증한다.
- Chromium에서 성공·부분 실패와 1440×1000·390×844·390×600·입력창 확대 상태를 확인한다. 브라우저 API를 모킹하고 실제 공지 게시·푸시를 보내지 않는다.
- 관리자 전체 테스트, pnpm verify, git diff --check를 실행한다. 실제 서버 요청 접수와 기기 FCM 수신 검증은 로컬 자동 테스트·mock 브라우저 검수와 구분한다.
