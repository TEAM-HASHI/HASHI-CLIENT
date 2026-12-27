# Page Spec: `ProfileNewPage`

Jira: HASHI-287 (리디자인), HASHI-120 (기존 API 연동), HASHI-293 (휴대폰 인증)

## Purpose

- 카카오 간편 로그인 후 추가 정보가 필요한 신규 회원이 프로필 정보를 입력하고 온보딩을 완료할 수 있게 한다.
- 기존 입력값 formatting, field validation, 중복 사전 검사와 `POST /api/v1/users/onboarding` 제출·완료 후 이동 계약을 유지한다.
- HASHI-287은 프로필 생성·수정 화면의 공통 UI를 정리한다. 휴대폰 번호 인증과 가입 조건은 아래 휴대폰 번호 인증 계약을 따른다.
- HASHI-253의 초대자 코드 UI를 재사용해 생성 화면에서만 입력받는다. HASHI-274에서 입력값을 검증하고, 유효한 코드만 가입 요청에 포함하며, 코드가 입력된 경우 유효해야 가입할 수 있다. 세부 동작은 아래 Requirements를 따른다.
- 카카오 OAuth 신규 회원 응답으로 내려온 `signup_token`은 HttpOnly cookie로만 전달되며, 프론트는 직접 읽거나 저장하지 않는다.

## 휴대폰 번호 인증

- `VITE_ONBOARDING_PHONE_VERIFICATION_ENABLED=true`일 때 가입하려는 번호로 OCTOMO 인증을 진행한다. 백엔드 `HASHI_SIGNUP_PHONE_ENABLED` 설정과 함께 활성화한다. 비활성 환경에서는 기존 가입 흐름을 유지한다.
- 입력값은 `010`으로 시작하는 11자리로 확인하고 하이픈을 제거해 보낸다. 번호 사용 가능 여부 검사에 통과한 뒤 인증 요청을 발급할 수 있다.
- 발급 응답의 수신번호와 문구로 기기의 문자 작성 화면을 열고, 사용자가 직접 문자를 보낸다. Apple 앱 가입은 앱 복귀 시, 모바일 브라우저 가입은 문자 작성창을 연 뒤 화면이 숨겨졌다가 다시 보일 때 같은 요청을 한 번 자동 확인한다. 복귀를 감지하지 못했거나 문자가 확인되지 않으면 버튼으로 확인할 수 있다. 데스크톱과 카카오 앱 가입은 `인증 확인`을 누른다. 문자 작성 화면을 여는 동작이 실패하면 `다시 인증`으로 새 요청을 발급한다.
- Apple 앱 가입 중 WebView가 새로 열려도 같은 가입 세션의 텍스트 입력과 휴대폰 인증 상태를 복원한다. 대기 중인 요청은 다시 발급하거나 문자를 열지 않고 확인하며, 유효시간이 지나면 `다시 인증`을 표시한다. 사진 파일은 다시 선택해야 한다.
- 서버가 `verified: true`를 반환하면 `휴대폰 번호 인증이 완료되었어요.`를 표시하고, 같은 번호로만 가입할 수 있다. 미수신은 `다시 확인`, 요청 만료·확인 한도 초과·번호 변경은 `다시 인증`을 표시한다.
- 번호 변경·세션 변경·화면 이탈 시 진행 중인 요청을 중단하고 이전 응답을 무시한다. 발급 요청 시작 시각부터 서버 유효시간을 적용한다. 서버가 가입 시 재인증을 요구하면 인증 상태를 해제한다.
- 기존 회원의 번호 변경 인증은 [프로필 수정 페이지 명세](../profileEdit/ProfileEditPage.spec.md)를 따른다.

## Route

- path: `/profile/new`
- path constant:
  - `ROUTES.profileNew`
- route owner:
  - `apps/client/src/app/router/routes.ts`
- layout:
  - `RootLayout`
  - bottom navigation layout 없음
- access type:
  - `authOnly`
- guard:
  - `AuthOnlyRoute`
- lazy loading:
  - `lazyPages.profileNew`
- bottom navigation:
  - no
- redirect:
  - unauthenticated: `ROUTES.loginRequired`
  - onboarding session: 접근 허용
  - authenticated member: `ROUTES.home`
- auth status:
  - uses `useAuthStatus`: no, guard owns auth status

## Requirements

- [ ] 상단에 `프로필 생성` 제목과 뒤로가기 버튼을 보여준다.
- [ ] 뒤로가기 버튼은 `navigate(-1)`을 실행한다.
- [ ] 화면 진입 시 기본 프로필 이미지를 보여준다.
- [ ] 기본 프로필 이미지는 HDS `Avatar`의 guest fallback을 사용한다.
- [ ] 프로필 이미지 수정 버튼은 이미지 파일 선택을 연다.
- [ ] 사용자가 이미지를 선택하면 원형 preview로 표시한다.
- [ ] 프로필 이미지는 `image/jpeg`, `image/png`, `image/webp` MIME 타입만 허용한다.
- [ ] 허용되지 않는 파일은 등록하지 않고 `이미지 파일만 등록해주세요.` 오류 문구를 표시한다.
- [ ] 5MB를 초과하는 프로필 이미지는 등록하지 않고 `5MB 이하의 이미지만 등록해주세요.` 오류 문구를 표시한다.
- [ ] `프로필 삭제` 버튼은 선택한 이미지를 제거하고 기본 프로필 이미지 상태로 되돌린다.
- [ ] 신규 프로필 생성 화면에서 `프로필 삭제`는 선택 파일 reset만 의미한다. 공통 draft의 이미지 상태는 `keep`으로 돌아가며, 가입 요청에는 이미지 삭제 필드를 보내지 않는다.
- [ ] 닉네임 입력 필드를 보여준다.
- [ ] 닉네임은 필수값이며 local mock 기반 중복 차단은 하지 않는다.
- [ ] 닉네임 중복 서버 응답이 오면 필드 아래에 `중복된 닉네임입니다.`를 필드 오류 문구로 표시한다.
- [ ] 닉네임 중복·익명 닉네임 예약어 여부는 서버가 판단한다. 프론트는 예약어 목록을 관리하지 않고 서버에서 내려준 오류 메시지를 표시한다.
- [ ] 생년월일 입력 필드를 보여준다.
- [ ] 생년월일은 필수값이며, 숫자 8자리를 `YYYYMMDD` 원본 값으로 관리한다.
- [ ] 생년월일은 사용자가 입력하는 동안 `YYYY/MM/DD` 형태로 표시한다.
- [ ] 생년월일이 숫자 8자리 실제 날짜가 아니면 필드 아래에 `생년월일을 정확히 입력해주세요.`를 빨간 오류 문구로 표시한다.
- [ ] 휴대폰 번호 입력 필드를 보여준다.
- [ ] 휴대폰 번호는 필수값이며, 숫자만 원본 값으로 관리한다.
- [ ] 휴대폰 번호는 사용자가 입력하는 동안 전화번호 구간에 맞춰 hyphen(`-`)을 포함해 표시한다.
- [ ] 인증 활성 환경에서 휴대폰 번호 옆에 인증 상태에 맞는 버튼을 표시하고, 인증 완료 전에는 가입을 차단한다.
- [ ] 영문 이름 입력 필드를 보여준다.
- [ ] 영문 이름은 선택값이며 Swagger 계약에 따라 최대 20자까지 입력할 수 있다.
- [ ] 이메일 입력 필드를 보여준다.
- [ ] 이메일은 필수값이며 이메일 형식이 아니면 field error를 표시한다.
- [ ] 생년월일 아래에 `초대자 코드 (선택)` 입력 필드를 보여준다. (Figma `온보딩 (친구초대 추가)`, node-id 11609-243428)
- [ ] 초대자 코드가 유효하면 필드 아래에 `확인되었습니다.`를 `Body 7 / success`로, 없으면 `존재하지 않는 코드 입니다.`를 `Body 7 / error`로 표시한다. 검증은 `POST /api/v1/users/onboarding/invite-code/validate`(500ms 디바운스, `useInviteCodeValidation`)로 하며, 문구 영역(`role="status"`)은 항상 렌더링하고 문구만 바꾼다. 검사 중·비어 있음·검사 실패(네트워크 등)에는 문구가 없다. 입력은 최대 10자, 앞뒤 공백만 trim해 검증·전송하고 대소문자는 바꾸지 않는다(서버 대소문자 기준 미확정).
- [ ] 초대자 코드가 비어 있으면 완료 버튼은 다른 필드 기준으로만 결정한다. 코드가 있으면 검증이 유효로 끝나야 활성화하고, 검사 중·무효·검사 실패는 비활성이다. 다시 입력하면 재검사한다.
- [ ] 가입 요청(`POST /api/v1/users/onboarding`)에 trim한 `inviteCode`를 포함하고, 비어 있으면 필드를 생략한다. 초대 코드 전용 오류 코드는 스키마에 없어 기존 오류 처리 경로를 그대로 탄다. 프로필 수정 화면에는 이 필드가 없다.
- [ ] 필수값과 validation이 모두 통과하지 않으면 하단 `완료` CTA를 비활성화한다.
- [ ] 활성화된 CTA 제출 시 form 값을 온보딩 API request body로 변환한다.
- [ ] 프로필 이미지가 선택되어 있으면 presigned URL을 발급받고 S3 업로드를 완료한 뒤 `fileKey`를 `profileImageKey`로 전송한다.
- [ ] 첫 S3 PUT이 실패하면 새 presigned URL을 발급받아 해당 파일만 1회 재시도하고, 최종 실패 시 온보딩 API를 호출하지 않는다.
- [ ] S3 업로드 성공 후 온보딩 validation이 실패하면 선택한 `File`이 바뀌지 않은 재제출에서 성공한 `fileKey`를 재사용한다.
- [ ] 제출 중에는 CTA와 모든 입력 필드, 프로필 이미지 수정·삭제 액션을 비활성화해 중복 submit과 요청 snapshot 변경을 막는다.
- [ ] 렌더링 상태가 바뀌기 전 같은 주기의 연속 제출도 mutation 진입점의 동기 잠금으로 차단한다. 성공·실패와 관계없이 요청 종료 후 잠금을 해제하며 입력값은 초기화하지 않는다.
- [ ] 제출 성공 시 온보딩 이후 화면으로 이동한다.
- [ ] 제출 성공 응답의 `Authorization` 헤더에서 정식 access token을 추출하고 인증 세션을 `authenticated`로 전환한 뒤 이동한다.
- [ ] field error로 매핑 가능한 제출 실패는 해당 input 아래에 표시한다.
- [ ] field error로 매핑할 수 없는 예상 가능한 conflict는 form 하단에 사용자 메시지로 표시한다.
- [ ] 인증/권한 오류는 온보딩 세션을 정리하고 `ROUTES.loginRequired`로 이동한다.
- [ ] 이미지 업로드 및 가입 요청 실패는 입력값과 미리보기를 유지하고 폼 안에 공통 오류 안내를 표시한다. 오류 수정 또는 재시도가 가능해야 한다.

## Data Dependencies

### Query

- `POST /api/v1/users/onboarding/phone/challenges`에 `phone`을 보내고 발급 ID, 수신번호, 문자 내용, 유효시간을 받는다. `POST /api/v1/users/onboarding/phone/confirm`에 같은 번호와 `challengeId`를 보내 `verified`를 확인한다. 웹·카카오는 온보딩 세션 쿠키를 사용하고, Apple 앱 가입은 RN 브리지가 네이티브에 보관한 가입 토큰으로 두 요청을 보낸다.
- `POST /api/v1/users/availability`로 닉네임, 휴대폰 번호, 이메일을 필드별로 사전 검사한다. POST 요청이지만 입력값별 검사 상태와 응답 경합을 Query로 관리한다.
- 생성과 수정은 `features/profile/api/checkProfileAvailability.ts`와 `features/profile/hooks/useProfileAvailability.ts`를 공유한다. 오류와 blur 연결도 공통 훅의 `bindFields`에서 처리한다.
- 형식 검증 통과 후 500ms 추가 입력이 없거나 blur 시 검사한다. 검사 중 및 값 변경 후 재검사 전에는 버튼과 submit 핸들러 모두 제출을 차단한다.
- 생성은 기존 프로필 값이 없으므로 모든 유효한 대상 필드를 검사한다. 수정은 초기값과 달라진 필드만 검사한다.
- 검사 결과는 필드, 값, 세션별로 분리한다. 이전 값의 지연 응답은 현재 입력에 반영하지 않는다.
- 사용 불가는 서버 문구를 해당 필드에 표시한다. 네트워크 오류나 잘못된 응답에서도 제출을 차단하고 입력값을 유지하며, blur 시 같은 값을 다시 검사할 수 있다.
- 사전 검사 이후 저장 시점에 발생한 중복 오류도 기존 온보딩 응답 처리로 표시한다. 프론트에서 익명 닉네임 예약어 목록을 관리하지 않는다.
- 검사 요청은 `credentials: include`로 signup_token 쿠키를 전달하며 프론트에서 쿠키를 읽지 않는다.

### Mutation

- mutation:
  - `POST /api/v1/users/onboarding`
  - endpoint function: `apps/client/src/pages/profileNew/api/requestOnboarding.ts`
  - auth: `signup_token` HttpOnly cookie
  - credentials: `include`
  - 요청 인증에는 accessToken, localStorage, sessionStorage, memory token을 직접 사용하지 않는다.
- profile image upload:
  - endpoint function: `apps/client/src/pages/profileNew/api/uploadProfileImage.ts`
  - `POST /api/v1/uploads/presigned-urls`
  - credentials: `include`
  - request usage: `profile`
  - response `uploadUrl`로 S3 `PUT` 업로드
  - S3 업로드 실행은 `apps/client/src/shared/api/uploadFileToPresignedUrl.ts`의 presigned URL uploader를 재사용한다.
  - 첫 S3 PUT 실패 시 새 presigned URL을 발급받아 1회 재시도한다.
  - response `fileKey`를 온보딩 API의 `profileImageKey`로 전달
  - 같은 `File`을 유지한 채 온보딩 validation 실패 후 재제출하면 앞서 성공한 `fileKey`를 재사용한다.
- request data:
  - `nickname`: trimmed string
  - `birthDate`: `YYYYMMDD` 또는 `YYYY/MM/DD` 입력값을 `yyyy-MM-dd`로 변환
  - `phone`: 하이픈 제거 후 숫자만 전송
  - `email`: trimmed string
  - `nameEng`: optional, 최대 20자, 빈 문자열이면 body에서 제외
  - `profileImageKey`: optional, presigned URL 업로드 완료 후 받은 S3 object key
- submit enabled condition:
  - 닉네임 `trim()` 결과가 1글자 이상
  - 닉네임 필수값 local validation 통과 상태
  - 생년월일이 숫자 8자리 실제 날짜
  - 휴대폰 번호가 지원하는 전화번호 길이와 숫자 형식
  - 이메일이 이메일 형식
  - 닉네임, 휴대폰 번호, 이메일의 현재 값에 대한 중복 검사가 모두 통과했고 검사 중이 아님
  - 제출 중이 아님
- success handling:
  - 제출 진입점에서 세션 버전을 동기적으로 고정하고 이미지 업로드 전, 가입 요청 전, 응답 처리 시 같은 버전을 확인한다. 요청 전 세션 변경 시 업로드와 가입 요청을 모두 시작하지 않는다. 이미지 업로드 중 세션이 바뀌거나 페이지를 떠나면 후속 가입 API를 호출하지 않는다.
  - `USER-201` 성공 응답의 `data.userId`가 number인지 검증한다.
  - response `Authorization` header의 bearer token을 추출해 `startAuthenticatedSession()`으로 새 인증 세션을 시작한다.
  - `redirectTo` search param이 허용된 내부 경로이면 해당 경로로 이동한다.
  - 허용된 `redirectTo`에 query string 또는 hash가 포함되어 있으면 허용 경로와 리뷰 메뉴 복귀에 필요한 식당 ID를 검증하고, 실제 이동 시에는 query string과 hash를 보존한다.
  - `redirectTo`가 없으면 `ROUTES.home`으로 이동한다.
- failure handling:
  - `COMMON-400`의 `errors[]` 중 `nickname`, `birthDate`, `phone`, `nameEng`, `email`은 field error로 표시한다.
  - `USER-001`은 nickname field error로 표시한다.
  - `USER-002`는 email field error로 표시한다.
  - `USER-003`은 phone field error로 표시한다.
  - `USER-004`는 form-level error로 표시한다.
  - `COMMON-401`, `COMMON-403`은 온보딩 세션을 정리하고 `ROUTES.loginRequired`로 이동한다.
  - `COMMON-500`, 최종 업로드 실패, 계약 위반 응답은 폼에 오류를 표시하고 입력값·이미지 미리보기를 유지한다.

## User Flow

1. 사용자가 카카오 간편 로그인 후 신규 회원으로 판정되면 `/profile/new`에 진입합니다.
2. 비회원이면 `AuthOnlyRoute`에 의해 `ROUTES.loginRequired`로 이동합니다.
3. 인증 완료 회원이면 `AuthOnlyRoute`에 의해 `ROUTES.home`으로 이동합니다.
4. onboarding session이면 프로필 생성 페이지를 렌더링합니다.
5. 사용자는 프로필 이미지를 선택하거나 기본 이미지를 유지합니다.
6. 사용자는 닉네임, 생년월일, 휴대폰 번호, 이메일을 입력하고 필요하면 영문 이름을 입력합니다.
7. page-local hook이 입력값, formatting 값, validation, submit 가능 여부를 계산합니다.
8. 모든 필수 rule이 true이면 하단 `완료` CTA가 활성화됩니다.
9. 사용자가 활성화된 CTA를 누르면 form submit이 실행되고 입력과 이미지 액션이 잠깁니다.
10. 프로필 이미지가 선택되어 있으면 presigned URL 발급과 S3 업로드를 먼저 수행합니다.
11. 온보딩 request body를 만들고 `POST /api/v1/users/onboarding`을 호출합니다.
12. 온보딩 API가 성공하면 access token을 저장하고 온보딩 이후 화면으로 이동합니다.
13. 제출 실패 시 입력값과 이미지 미리보기를 유지하고 오류 메시지를 표시합니다. 인증 실패는 세션을 정리하고 로그인 필요 화면으로 이동합니다.

## State

- local state:
  - selected profile image preview URL
  - selected profile image file
  - profile image file error message
  - onboarding API의 form-level error message
  - owner: `useProfileForm`
- form state:
  - `nickname`
  - `birthDate`
  - `phoneNumber`
  - `englishName`
  - `email`
  - owner: `useProfileForm`
  - `react-hook-form`, `zod`는 이번 티켓에서 추가하지 않는다.
  - 추후 폼 표준화 시 `react-hook-form` + `zod resolver` 기반으로 validation, submit 가능 여부, payload 변환을 schema 중심으로 재검토한다.
- URL state:
  - optional `redirectTo` search param
  - 허용 경로:
    - `ROUTES.reviewNew`
    - `ROUTES.restaurantReservationNew`
    - `ROUTES.anywhereReservation`
    - `ROUTES.reservationRequest`
- server state:
  - profile image presigned URL response
  - onboarding mutation response
- derived state:
  - `formattedBirthDate`
  - `formattedPhoneNumber`
  - `fieldErrors`
  - `isNicknameValid`
  - `isBirthDateValid`
  - `isPhoneNumberValid`
  - `isEmailValid`
  - `canSubmit`
  - owner: `useProfileForm`

## Validation

- `nickname`
  - rule: `trim()` 결과가 1글자 이상
  - trigger: 입력값 변경 시마다 실시간 검증
  - 중복 닉네임은 local mock으로 제출을 막지 않고 온보딩 API의 `USER-001` field error를 표시한다.
  - error message: 필수값 누락 시 `닉네임을 입력해주세요.`, 중복·예약어 서버 응답 시 서버에서 내려준 `중복된 닉네임입니다.`
- `birthDate`
  - rule: 숫자 8자리, 실제 날짜, 과거 날짜, submit 시 `yyyy-MM-dd`로 변환 가능
  - error message: `생년월일을 정확히 입력해주세요.`
- `phoneNumber`
  - rule: 인증 활성 시 `010`으로 시작하는 11자리, 비활성 시 기존 `^0\d{9,10}$`에 맞는 10~11자리
  - error message: 형식 오류는 `올바른 휴대폰 번호를 입력해 주세요.`, 중복은 `이미 사용 중인 휴대폰 번호예요.`
- `englishName`
  - rule: 선택값, 최대 20자
  - error message: 서버 `nameEng` field error의 `reason`
- `email`
  - rule: 이메일 형식
  - error message: `이메일을 정확히 입력해주세요.`
- submit enabled condition:
  - 모든 필수 rule이 true
  - 제출 중이 아님

## UI Structure

```text
ProfileNewPage
  useProfileNewPage
  FixedHeaderWrapper
    Header
      BackAction
      Title
  Form#PROFILE_NEW_FORM_ID
    ProfileImageSection
      Avatar
      ImageEditButton
      ProfileDeleteButton
      HiddenFileInput
    ProfileFields
      InputField: nickname
      FieldError
      InputField: birthDate
      FieldError
      InputField: phoneNumber
      FieldError
      InputField: englishName
      InputField: email
      FieldError
    FormError
  ProfileFormBottomBar
    CompleteButton
```

## Component Mapping

- HDS component:
  - `Header`
  - `IconButton`
  - `Avatar`
  - `InputField`
  - `Button`
- app shared component:
  - none
- app shared asset:
  - none
- feature component:
  - `ProfileImageSection`
  - `ProfileFields`
  - `ProfileFormBottomBar`
  - `FieldError`
- page-local component:
  - none
- page-local hook:
  - `useProfileNewPage`
  - `useProfileNewMutation`
  - `useUploadedProfileImageKey`
- feature hook:
  - `useProfileForm`
- feature utils:
  - `formatBirthDateInput`
  - `formatPhoneNumberInput`
  - `checkIsValidBirthDate`
  - `checkIsValidEmail`
- page-local utils:
  - `getAllowedProfileNewRedirectPath`
  - `applyProfileNewOnboardingError`
- page-local constants:
  - `PROFILE_NEW_FORM_ID`
  - `SUPPORTED_PROFILE_IMAGE_MIME_TYPES`
  - `PROFILE_IMAGE_ACCEPT`
  - `PROFILE_IMAGE_MAX_FILE_SIZE_BYTES`
- icon:
  - `BackIcon`
  - `PencilIcon`

## Error Handling

- API error:
  - `ApiError`의 `status`, `code`, `fieldErrors`를 기준으로 처리한다.
  - `COMMON-400` field errors는 서버 `reason`을 field error로 표시한다.
  - `USER-001`, `USER-002`, `USER-003`은 각각 닉네임, 이메일, 휴대폰 번호 field error로 표시한다.
  - `USER-004`는 form-level error로 표시한다.
  - `COMMON-401`, `COMMON-403`은 `clearAuthSession()` 후 `ROUTES.loginRequired`로 이동한다.
  - `COMMON-500`, 네트워크/타임아웃/최종 업로드 실패는 폼에 오류를 표시하고 다시 제출할 수 있게 한다.
- validation error:
  - 닉네임 중복 오류는 서버 응답 후 표시하고, 사용자가 닉네임을 수정하면 해제한다.
  - 생년월일, 휴대폰 번호, 이메일 오류는 blur 이후 또는 submit 시도 이후 표시한다.
- exceptional case:
  - 파일 선택을 취소하면 기존 이미지 상태를 유지한다.
  - 이미지가 아닌 파일은 선택해도 preview로 반영하지 않고, 프로필 이미지 영역 근처에 오류를 표시한다.
  - 5MB를 초과하는 이미지는 선택해도 preview로 반영하지 않고, 프로필 이미지 영역 근처에 오류를 표시한다.
  - file input `accept`와 handler/API 검증은 같은 `image/jpeg`, `image/png`, `image/webp` allowlist 상수를 사용한다.
  - `redirectTo`에 query string 또는 hash가 붙어도 허용 여부는 `pathname`과 리뷰 메뉴 복귀 시 필요한 `reviewRestaurantId`로 판단한다.
  - `redirectTo`가 외부 URL이거나 허용되지 않은 내부 경로이면 무시하고 `ROUTES.home`으로 이동한다.
- user-facing message:
  - field error는 해당 input 바로 아래 빨간 텍스트로 표시한다.
  - form-level error는 form 하단 또는 CTA 위 영역에 표시한다.
- retry or fallback:
  - 사용자가 값을 수정하면 관련 field error를 초기화하거나 재검증한다.
  - 프로필 생성 실패 후 사용자는 값을 유지한 채 다시 제출할 수 있다.
  - S3 PUT은 실패한 파일에 한해 새 presigned URL로 1회 재시도한다.
  - S3 업로드 이후 온보딩 validation이 실패하면 선택한 `File`이 유지되는 동안 성공한 `fileKey`를 재사용한다.

## Navigation

- entry:
  - 카카오 간편 로그인 완료 후 추가 정보 입력이 필요한 신규 회원 플로우
- links:
  - none
- route params:
  - none
- search params:
  - optional `redirectTo`
- success redirect:
  - allowed `redirectTo`
  - allowed `redirectTo`의 query string/hash 보존
  - fallback `ROUTES.home`
- failure redirect:
  - onboarding auth failure: `ROUTES.loginRequired`
- back behavior:
  - `navigate(-1)`
- auth redirect:
  - unauthenticated users redirect to `ROUTES.loginRequired` through `AuthOnlyRoute`
  - new users with onboarding session can access `/profile/new`
  - authenticated members redirect from `/profile/new` to `ROUTES.home`

## Implementation Notes

- `ProfileNewPage`는 화면 섹션 조합만 담당한다.
- `useProfileNewPage`는 navigation, search param, form submit event, mutation pending 상태를 조합한다. 요청 실패는 공통 폼의 오류 상태로 전달한다.
- form state, formatting, validation, submit draft 생성은 `features/profile`의 `useProfileForm`에서 소유한다.
- `useProfileForm`은 form 값, formatting, validation, 서버 field/form error와 submit draft 생성을 소유한다.
- submitting 상태는 `useProfileNewPage`가 mutation의 `isPending`으로 관리하며 CTA와 입력 잠금 상태에 반영한다.
- `useProfileNewMutation`은 TanStack Query mutation, profile image key 확보, onboarding request body 생성, 성공 시 access token 저장과 redirect, auth failure redirect, handled/unhandled error 분기를 소유한다.
- `useUploadedProfileImageKey`는 같은 `File` 객체로 재제출할 때 성공한 profile image `fileKey`를 재사용하는 정책을 소유한다.
- `features/profile/utils/profileApiError`는 생성과 수정의 API error code와 field error를 profile form의 field/form error로 반영하는 정책을 소유한다.
- `profileNewRedirect`는 `redirectTo` query param을 허용된 내부 route로 제한하고, 허용된 path의 query string/hash를 보존하는 정책을 소유한다.
- `requestOnboarding`과 `uploadProfileImage`는 React, route, UI state를 알지 않는다.
- `signup_token`은 HttpOnly cookie이므로 프론트 코드에서 읽거나 저장하지 않는다.
- 온보딩 API 요청에 Authorization header를 임의로 추가하지 않는다.
- 온보딩 API와 presigned URL 발급 요청은 `credentials: 'include'`를 명시한다.
- presigned URL의 `uploadUrl`은 S3 업로드에만 사용하고, 온보딩 API에는 `fileKey`만 `profileImageKey`로 보낸다.
- 프로필 이미지 MIME allowlist와 file input `accept` 값은 `features/profile/constants/profileImage.ts`에서 단일 관리한다.
- 하단 CTA는 `form` attribute와 `PROFILE_NEW_FORM_ID`를 연결해 submit한다.
- `redirectTo`는 리뷰 작성·예약 경로와 리뷰 메뉴에서 로그인한 사용자의 복귀 경로만 허용한다. 리뷰 메뉴 복귀 시 `/restaurants/today`, `/map`, `/restaurants/:restaurantId`에는 양의 안전한 정수 `reviewRestaurantId`가 필요하며, 상세 경로의 경우 두 식당 ID가 일치해야 한다.
- 공통 프로필 UI는 `@/features/profile/...`, 온보딩 전용 로직은 `@/pages/profileNew/...` alias를 사용한다.
- HDS 컴포넌트에는 route, API, submit, tracking, 제품 검증 정책을 넣지 않는다.
- `InputField`는 error UI를 소유하지 않으므로 프로필 폼에서 공유하는 `FieldError`를 `features/profile`에 둔다.
- 프로필 이미지 수정 버튼은 텍스트 없는 버튼이므로 `aria-label`을 제공한다.

## Verification

- [ ] `corepack pnpm format:check`
- [ ] `git diff --check`
- [ ] `corepack pnpm --filter @hashi/client lint`
- [ ] `corepack pnpm --filter @hashi/client typecheck`
- [ ] `corepack pnpm --filter @hashi/client build`
- [ ] `corepack pnpm --filter @hashi/client test`
- [ ] `corepack pnpm --dir apps/client exec vitest run src/pages/profileNew`
- [ ] `/profile/new` route 접근 확인
- [ ] 비회원 접근 시 `ROUTES.loginRequired` redirect 확인
- [ ] 인증 완료 회원 접근 시 `ROUTES.home` redirect 확인
- [ ] bottom navigation layout 미포함 확인
- [ ] 뒤로가기 버튼 동작 확인
- [ ] 기본 프로필 이미지, 이미지 선택, 이미지 수정, 이미지 삭제 상태 확인
- [ ] 닉네임 중복 오류 표시 확인
- [ ] 중복 사전 검사 대기, 중복 및 검사 실패 시 가입 요청 차단과 기존 입력 유지 확인
- [ ] 사용 가능한 값으로 변경하거나 실패한 검사를 재시도하면 완료 버튼 활성화 확인
- [ ] 생년월일 formatting과 오류 표시 확인
- [ ] 휴대폰 번호 formatting과 오류 표시 확인
- [ ] 영문 이름 최대 20자 제한과 `nameEng` field error 표시 확인
- [ ] 이메일 오류 표시 확인
- [ ] CTA disabled / enabled / submitting 상태 확인
- [ ] submitting 중 모든 입력 및 프로필 이미지 수정·삭제 비활성화 확인
- [ ] 같은 렌더 주기에서 연속 제출해도 가입 요청 1회만 전송되는지 확인
- [ ] 요청 전 세션 변경 시 사진 선택 여부와 관계없이 업로드·가입 요청을 보내지 않고 새 세션을 유지하는지 확인
- [ ] submit 성공 후 `redirectTo` 또는 `ROUTES.home` 이동 확인
- [ ] presigned URL 발급 후 S3 업로드, `profileImageKey` 전송 확인
- [ ] S3 PUT 실패 시 새 presigned URL로 1회 재시도 확인
- [ ] 온보딩 validation 실패 후 동일 이미지 재제출 시 기존 `fileKey` 재사용 확인
- [ ] `COMMON-400`, `USER-001`, `USER-002`, `USER-003`, `USER-004` 처리 확인
- [ ] `COMMON-401`, `COMMON-403` 세션 정리 및 `ROUTES.loginRequired` 이동 확인
- [ ] `COMMON-500` 및 업로드 실패 시 입력·이미지 유지와 재시도 확인
- [ ] 키보드 표시 상태에서 입력 필드, 오류 메시지, 하단 CTA가 가려지지 않는지 확인
