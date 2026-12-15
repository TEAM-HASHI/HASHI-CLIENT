# Notifications — HASHI-289

## Purpose / Sources

알림의 서비스 공지 탭을 실제 목록·상세 API에 연결한다. 소식 알림 API·홈 빨간 점·RN·어드민은 후속 범위다.
HASHI-PLAN `8dd94df`의 NOTIFICATION_NOTICE, 최신 user OpenAPI의 NoticeListResponse/NoticeResponse를 따른다.
소식 표시·목적지 계약은 `components/NotificationNews.spec.md`, 알림 헤더·탭은 `features/notification/components/NotificationLayout.spec.md`를 유지한다.

## Route / access / layout

- `/notifications`: 기존 public route. 기본 탭은 소식이며 `?tab=notice`는 서비스 공지, `?tab=notice&notice={id}`는 실제 상세를 연다.
- 회원·비회원 모두 공지 조회 가능. 비회원 소식에만 기존 하단 내비게이션을 표시한다. 서비스 공지·상세에는 표시하지 않는다.
- 목록 뒤로가기는 이전 화면, 직접 진입은 홈 replace. 상세에서 뒤로가면 목록 진입 시 저장한 탭·조회 페이지 수·스크롤을 복원한다.
- 기기 상태바·모서리를 웹에서 그리지 않고 기존 RN 공통 레이아웃을 유지한다.

## Data Dependencies / API Integration Map

| UI        | API                                                            | Query / key                                                                 | 실행·오류·동기화                                                                                                                                                                                         |
| --------- | -------------------------------------------------------------- | --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 공지 목록 | `GET /api/v1/notices`, 첫 cursor 생략, 이후 서버 string cursor | `useNoticeInfiniteQuery` / `noticeQueryKeys.infiniteList(sessionVersion)`   | 공지 목록을 볼 때 실행. 10개씩 최신순, 서버의 hasNext/nextCursor 사용. 최초 오류는 로컬 재시도, 추가 오류는 기존 목록 유지.                                                                              |
| 공지 상세 | `GET /api/v1/notices/{noticeId}`                               | `useNoticeDetailQuery` / `noticeQueryKeys.detail(noticeId, sessionVersion)` | 유효한 선택 ID에만 실행. 목록에서 선조회하지 않고 매번 상세 진입 시 서버에 재조회. 회원의 새 조회 성공 후 이전 목록 요청을 취소하고 현재 세션의 해당 항목을 read=true로 갱신한 뒤 목록을 stale 처리한다. |

- 별도 읽음 mutation은 없다. 상세 GET 자체가 서버 읽음 기록을 수행한다. 비회원은 읽음을 저장하지 않는다.
- `NOTICE/EVENT/UPDATE`를 공지/이벤트/업데이트 배지에 매핑하고 `read`를 그대로 표시한다. 날짜는 기존 공통 formatter, 본문·링크·이미지 뷰어는 기존 notice feature를 재사용한다.
- 기존 `/notices`, `/notices/{id}`도 같은 notice feature의 세션별 query와 읽음 동기화를 사용한다.
- 세션 전환·로그아웃 시 기존 회원의 목록과 늦은 응답을 새 세션에 표시하지 않는다. 토큰 자체를 query key나 저장소에 넣지 않는다.

## UI states / navigation

- 조회 전·진행 중은 기존 LoadingScreen, 최초·상세 실패는 `정보를 불러오는 중 문제가 발생했어요.`와 `다시 시도하기`를 표시한다.
- 추가 조회와 목록 재조회 중에는 하단 감지를 중지하고, 완료 후 다시 감지해 추가 조회가 멈추지 않도록 한다. 추가 조회 실패 시 기존 목록 아래 재시도를 제공한다. API가 빈 목록을 반환하면 기존 공지 화면과 같은 `등록된 공지사항이 없어요.` 문구만 표시하되, 비어 있는 캐시를 재조회하다 실패하면 오류·재시도를 제공한다.
- 잘못된 ID 및 현재 진입에서 확정된 상세 HTTP 404는 `확인할 수 없는 공지예요` 토스트를 한 번 표시하고 목록으로 replace한다. 해당 캐시 항목을 제외하고 목록을 갱신한다. 5xx·네트워크 오류를 삭제된 공지로 처리하지 않는다.
- 상세 뒤로가기·탭 전환은 이미 조회한 페이지를 유지한다. query cache가 만료된 POP 복귀는 저장한 페이지 수까지 cursor를 순차 재조회한 뒤 스크롤을 복원한다. 복원 중 추가 조회 오류는 목표 페이지 수·스크롤을 유지하고 재시도에서 임의로 목표를 늘리지 않는다.
- 본문 내부 링크 이탈 전 위치를 저장한다. 보호 링크의 로그인 복귀와 외부 링크 새 탭은 기존 공통 본문을 따른다.
- 서버 본문·이미지를 포함한 원본 데이터와 읽음 ID는 history 저장소에 기록하지 않는다. entry key·auth session version·회원 여부별 위치와 페이지 수만 보관한다. 소식 검수용 표시 상태는 기존 계약을 유지한다.

## Boundaries / preview

- 공통 API·DTO·세션별 query·읽음 동기화: `features/notice`. API 함수는 request만 사용하고 Query·UI에 의존하지 않는다.
- 서비스 공지 페이지 모델과 조회 페이지 복원: `pages/notifications/hooks/useServiceNotices`, `utils/serviceNotices`.
- 기존 서비스 공지 fixture·샘플 이미지를 제거한다. 임의 preview 파라미터로 공지 서버 실패나 읽음을 가장하지 않는다.
- 소식 `previewNews`, `previewUser`는 기존 DEV 검수 범위로 유지하며 실제 인증을 우회하지 않는다. 일반 회원의 소식은 API 준비 안내, 비회원은 기존 로그인 유도다.

## Verification

- Vitest: 실제 DTO 매핑·세 유형·회원/비회원 읽음, 캐시된 상세 재조회, 로그인/로그아웃 캐시 분리·늦은 응답, 최초/추가/상세 재시도, 비어 있는 캐시 재조회 오류, 재조회 중 하단 도달 후 추가 조회 재개, 중복 observer 방지, 삭제·잘못된 ID, 탭·상세·캐시 만료 POP 복원, 이미지 뷰어 포커스, 기존 소식 회귀.
- API wrapper: cursor 전달과 null 종료, signal 전달, 잘못된 페이지 계약·빈 성공 응답 거절.
- client lint·typecheck·test·build와 전체 `pnpm verify`. 페이지 테스트는 API 모듈을 모킹하며 실제 API 환경값에 의존하지 않는다.
- 320/393/430px에서 목록·상세와 고정 영역·이미지·오류 UI를 확인한다. 실제 회원 로그인과 기기 푸시는 별도 통합 검수 대상이다.
