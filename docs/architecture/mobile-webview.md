# Mobile WebView

HASHI Mobile (`apps/mobile`)은 Expo 기반 iOS/Android 앱입니다. 단일 WebView에서 기존 HASHI 웹을 표시하고, 지원되는 화면의 하단 탭과 일부 헤더는 RN으로 렌더링합니다.

## Current Scope

- HTTPS 웹 주소 설정, WebView 오류 안내와 재시도. 페이지 로딩 표시는 웹에서 관리합니다.
- 설치 앱 시작 시 iOS는 네이티브와 RN 스플래시에 같은 로고·문구 이미지를 사용합니다. Android는 네이티브에서 흰 배경, RN에서 로고와 문구를 표시합니다. RN 스플래시는 약 3초 뒤 페이드아웃합니다.
- 같은 출처의 일반 이동은 WebView 안에서 처리하고, 외부 HTTPS·전화·메일 링크와 새 창은 OS에 전달
- HASHI 카카오 채널 링크는 카카오톡 1:1 채팅을 먼저 열고, 열 수 없으면 HTTPS 채널 페이지로 이동합니다. 기존 웹의 HASHI 채널 HTTP 주소도 같은 방식으로 처리하며, 다른 HTTP 주소나 임의의 앱 스킴은 허용하지 않습니다.
- iOS TestFlight용 EAS 프로젝트 연결, Apple 배포 서명 및 내부 테스트 배포 완료
- Android 실기기용 QA APK 빌드, Google Play 내부 테스트는 후속 작업
- 앱의 카카오 로그인은 RN에서 처리하고, WebView는 일회용 코드 교환 후 기존 웹 인증 API를 사용합니다. 일반 브라우저 로그인은 그대로입니다.
- RN은 설치 UUID·FCM 토큰·OS 알림 권한과 기기 등록을 관리합니다. 앱 시작·복귀·토큰 갱신은 권한을 조회하고, 권한 요청은 웹의 명시적인 브리지 동작에서만 실행합니다. 회원 기기의 권한 허용·토큰 갱신·상태 조회는 현재 앱 세션을 새로 발급받아 등록하며, OS 권한 창이 닫히기 전에는 인증을 확보하지 않습니다. HASHI-305의 HASHINotificationConsent/1 capability는 설치별 최초 안내 완료 이력을 SecureStore에 유지하고 complete-consent 액션으로 저장합니다. 재설치 시 새 설치 ID에는 이전 이력이 적용되지 않습니다. 로그인 연결 실패도 같은 경로로 재시도하며, 로그아웃은 같은 설치 ID로 서버에 연결 해제를 요청합니다. 해제가 확인되지 않으면 재시도 정보를 보관하고 기기 등록을 보류합니다. 계약·검증·서버 순서 보장의 한계는 [Notifications spec](../../apps/mobile/src/features/notifications/Notifications.spec.md)을 따릅니다.
- iOS 왼쪽 가장자리 스와이프와 Android 시스템 뒤로가기는 웹에 뒤로가기를 요청하며, 예약·컬렉션 입력 보호를 우회하지 않음
- 앱과 웹은 `@hashi/mobile-webview-protocol`에서 뒤로가기 메시지 형식과 검증을 공유합니다. 같은 WebView의 화면 이동은 문서 ID와 요청 번호로 확인합니다. 열린 팝업의 닫기, 화면별 뒤로가기, 기본 히스토리 순서로 처리하고 폼의 기존 이탈 확인을 유지합니다. 1.5초 안에 웹 응답 또는 이동을 확인하지 못하면 강제로 화면을 벗어나지 않습니다.
- 컬렉션 팝업은 실제로 표시될 때 기존 닫기 동작을 등록합니다. 저장·이동·삭제 등 제출 중에는 앱 뒤로가기도 닫기 버튼과 마찬가지로 화면을 벗어나지 않습니다.
- iOS에서 호환되는 웹으로 앱 내부 페이지를 이동할 때만 미리보기를 캡처합니다. 최대 8개, 데이터 URI 합계 200만 자를 앱 메모리에 보관합니다. 이전 화면·캡처가 없거나 동작 줄이기가 켜져 있으면 기본 뒤로가기만 사용합니다. Android와 예약·컬렉션 편집 화면에는 이 효과를 적용하지 않습니다.
- 캡처에 실패하면 최대 대기 시간(300ms)을 채우지 않고 이동합니다. 새 이동이 들어오면 이전 캡처 대기를 취소합니다. 팝업이나 화면별 뒤로가기 규칙으로 현재 화면을 먼저 처리해야 할 때는 미리보기를 숨깁니다.
- 현재 화면에 고정 하단 탭이 있으면 그 영역에서는 스와이프를 시작할 수 없고, 드래그 중 탭도 움직이지 않습니다. 상세처럼 현재 화면에 탭이 없으면 이전 화면의 탭이 미리보기에 포함됩니다. 미리보기는 이전 웹 화면과 필요한 RN 요소가 그려지거나 대기 시간이 끝날 때까지 유지합니다.
- 앱은 홈·저장·지도·내 예약·마이 하단 탭과 홈 로고·검색, 저장 목록 및 내 예약의 제목을 RN으로 표시합니다. 선택 탭·경로·로그인 가드·지도 재선택은 웹 라우터에서 결정합니다.
- 지원 앱에서는 웹이 탭·헤더 영역을 알려 주고, 레이아웃 공간을 유지한 채 해당 UI를 RN으로 전환합니다. 일반 브라우저, 구버전 앱·웹 조합, 웹 모달 표시 중에는 기존 웹 UI를 사용합니다. 식당 상세·예약·컬렉션 폼과 나머지 헤더는 웹 그대로입니다.
- 네이티브 토스트를 지원하는 앱은 전달 가능한 토스트를 같은 상단 위치에서 RN으로 표시하고 헤더를 유지합니다. 미등록 아이콘이나 해당 그림을 지원하지 않는 앱은 원본 웹 토스트를 표시합니다. 지도 안내와 검색 경고의 밝은 아이콘은 기존 `HASHIToast/2`를 사용하고, 예약 요청 오류의 어두운 아이콘은 `HASHIToast/3`을 추가로 확인합니다. 두 변형 모두 웹과 RN에서 같은 SVG 원본을 사용합니다.
- 문서 로드를 시작하면 이전 RN 탭·헤더·토스트를 숨기고, RN 탭·헤더는 새 문서의 영역을 수신한 뒤 표시합니다. 같은 화면에서 모달을 닫을 때는 앱이 새 탭 영역을 수락할 때까지 웹 탭을 유지합니다.
- 신규 가입 및 운영 배포는 후속 작업

## App review sign-in link

- `https://www.hashi.kr/app-review/sign-in` opens the separate native review screen without changing the existing login UI or WebView location. The URL accepts no credentials or redirect parameters.
- The native form sends credentials to `POST /api/v1/auth/app/review/login` only. A successful login stores a regular member session and reopens the WebView through the existing one-time exchange flow. A review login does not replace a saved account session. Reissue and logout use the same session APIs as normal app login.
- When the WebView reopens after native sign-in, the handoff user-agent marker lets a temporary restore failure show the existing retry screen instead of rendering the home screen as signed out. Retry requests a fresh exchange code from the saved session without submitting the sign-in form again. Native logout ends this handoff in the current and subsequent documents without reloading the WebView.
- After sign-in, reservations, payment instructions, notification device registration and settings, and recent-restaurant history all use the normal member flow. The server applies standard member permissions and business rules; a reservation submitted against production can enter the operator queue. Use seeded sample data for review and avoid asking for personal information.
- iOS associates this exact path with the release app through `apps/client/public/.well-known/apple-app-site-association`. Deploy the file and its `Content-Type: application/json` entry in `vercel.json` together, including on `main`. Before building, use an App Store provisioning profile generated after enabling Associated Domains for the release App ID. After deployment, check the production URL and Apple CDN, and verify the signed release app includes `applinks:www.hashi.kr`.
- Android has the exact-path verification filter in the app config. `apps/client/public/.well-known/assetlinks.json` uses the Digital Asset Links JSON from the Play Console App signing page for `kr.hashi.app`, not the upload certificate. Before release, verify that the file is served directly as JSON at `https://www.hashi.kr/.well-known/assetlinks.json` and that the Play-signed build verifies the domain.
- Before submission, test the link with clean installs of the iOS and Play-signed Android release builds and verify that unrelated HASHI URLs still open as before. Put the exact URL and separate credentials in the store review instructions after the API and end-to-end verification are complete.

## Run

저장소 루트에서 실행합니다.

```sh
pnpm install --frozen-lockfile
cp apps/mobile/.env.example apps/mobile/.env.local
pnpm dev:mobile
```

`EXPO_PUBLIC_WEB_URL`에는 폰에서 접근할 수 있는 HTTPS 주소만 설정합니다. 공개 환경변수이므로 비밀 값을 넣지 않습니다. 예시 파일은 QA 웹을 가리킵니다. 로컬 웹을 연결하려면 별도로 접근 가능한 HTTPS 주소가 필요합니다.

## App Login QA

- EAS 개발 빌드와 iOS·Android 내부 QA 빌드는 `https://mobile-qa.hashi.kr`을 사용합니다. 이 주소는 기존 Vercel QA 프로젝트에 직접 연결하고 기존 `vercel.app` 주소로 리다이렉트하지 않습니다. 도메인 연결, QA 웹 코드 반영, dev API Origin 허용이 완료된 뒤 사용합니다.
- 기존 회원의 RN SDK 로그인에는 웹 OAuth 리다이렉트 URI 변경이 필요하지 않습니다. 일반 브라우저 로그인과 신규 가입은 이 QA 범위에서 제외합니다.
- EAS의 `preview` 환경과 로컬 설정에 `EXPO_PUBLIC_KAKAO_NATIVE_APP_KEY`를 설정합니다. `development`, `ios-qa`, `android-qa`는 키가 비어 있으면 빌드를 중단합니다. 로컬에서 빌드 설정을 읽을 때 키를 찾지 못하면 `eas env:exec preview '<빌드 명령>'`으로 Preview 환경변수를 빌드 명령에 전달합니다. 네이티브 앱 키만 사용하고 카카오 Admin 키나 client secret은 넣지 않습니다.
- `EXPO_PUBLIC_API_URL`과 WebView 웹의 API 설정이 같은 QA 서버를 가리키는지 확인합니다. QA 웹에도 앱 로그인 연동 코드가 배포되어야 합니다.
- 카카오 콘솔에서 `kr.hashi.app`의 iOS 번들 ID, Android 패키지와 개발 빌드 서명 키 해시를 등록하고, dev 서버의 `KAKAO_APP_ID`가 같은 카카오 앱의 숫자 ID인지 확인합니다.
- 로컬 Android 디버그용 카카오 키가 별도인 경우 Android QA 중에만 `apps/mobile/.env.development.local`의 `EXPO_PUBLIC_KAKAO_NATIVE_APP_KEY`에 팀에서 공유한 `EXPO_PUBLIC_KAKAO_ANDROID_DEV_APP_KEY` 값을 설정합니다. Android prebuild와 APK 빌드를 다시 실행하고 Metro도 재시작합니다. APK의 카카오 콜백 스킴과 실행 중 SDK의 키가 일치해야 합니다. iOS 개발에도 영향을 주므로 동시 실행하지 않고 QA 후 해당 설정을 원복합니다.
- 카카오 SDK 로그인은 Expo Go에서 테스트할 수 없습니다. `apps/mobile`에서 `pnpm dlx eas-cli@latest build --platform ios --profile development` 또는 같은 명령의 `--platform android`로 개발 빌드를 만들고, 설치 후 `pnpm dev:client`를 실행합니다.
- iOS 개발 빌드에서는 카카오 SDK의 네트워크 요청과 충돌하는 Expo 네트워크 검사기를 비활성화합니다. 이 설정을 반영하려면 iOS 개발 빌드를 다시 설치해야 합니다.
- 앱 재실행 시 기기 등록이 먼저 토큰을 갱신했다면 첫 WebView 자동 복구에서 만료까지 30초 넘게 남은 액세스 토큰을 재사용합니다. 서버가 해당 토큰을 거부하면 한 번 재발급합니다. QA 시 재실행마다 앱 재발급 1회와 WebView 코드 발급 성공을 확인하고, 로그아웃 후에는 재발급이 없는지 확인합니다.
- WebView 세션 연결이 실패하면 로그인 버튼으로 재시도할 수 있습니다. 유효한 RN 세션이 있으면 카카오톡을 다시 열지 않고 WebView 세션을 연결합니다. 사용자가 직접 로그인할 때 저장 세션의 앱 재발급이 400·401·403·404로 거절되거나 재발급 후 WebView 코드 발급이 401이면 이전 연결 해제와 로컬 정리를 먼저 확인한 뒤 선택한 제공자(카카오 또는 Apple)의 로그인을 한 번 시작합니다. 정리를 확인하지 못하면 새 계정의 세션을 발급·저장하지 않고 `logout-unconfirmed`로 응답합니다. 자동 복원은 네이티브 로그인을 열지 않으며, 네트워크 오류·요청 제한·서버 오류는 저장 세션을 폐기하지 않습니다.
- 로그아웃의 401 응답과 이미 만료·폐기된 앱 세션은 기기 연결 해제 완료로 간주하지 않습니다. 활성 인증은 정리하고, 원래 설치 ID와 연결 해제 전용 refresh 정보를 별도 SecureStore 항목에 보관해 앱 시작·복귀 때 기존 로그아웃 API로 재시도합니다. 로그인·복원·복귀는 진행 중인 명시적 로그아웃 결과를 공유하며, 이전 preflight의 늦은 응답은 새 로그아웃이나 로그인을 덮어쓰지 않습니다. 미확인 동안 자동 인증 복원과 기기 등록을 차단하고, 서버 성공 및 로컬 정리가 모두 완료되어야 `signed-out`으로 응답합니다. 서버는 만료·폐기된 세션의 멱등한 연결 해제와 늦게 도착한 기기 등록의 재연결 방지를 보장해야 합니다.
- 저장 실패로 pending 항목이 없더라도 로그아웃 intent가 남아 있으면 기기 등록을 보류합니다. pending 기록을 읽지 못했을 때 원본을 덮어쓰지 않으며, 백업 저장에 실패하면 마지막 refresh 정보를 삭제하지 않습니다. 완료된 정리는 별도 `confirmed` intent로 구분합니다. 기존 앱의 `1` intent는 refresh 정보가 이미 삭제되었다면 완료된 로그아웃으로 호환 처리합니다. 새 `pending` intent나 손상된 기록은 refresh 정보가 없더라도 해제를 추정하지 않으므로, 서버의 소유권 검증이 있는 복구 경로가 필요합니다.
- 후속: 복원 실패 진단은 인증 값을 제외한 실패 단계만 기록하는 방식을 검토합니다. WebView 세션만 만료될 때의 자동 재연결은 별도 검증 후 적용합니다.
- 인증 브리지는 WebView 최상위 프레임의 메시지만 처리합니다. Android에서 발신 프레임을 확인할 수 없는 구형 System WebView는 앱 인증을 지원하지 않으므로 업데이트가 필요합니다. WebView 네이티브 패치 변경은 새 앱 빌드를 설치해야 반영됩니다.
- iOS·Android에서 로그인과 취소, 앱 재실행 후 복원, WebView 계정 조회, 로그아웃 후 재실행을 확인합니다. 코드 교환의 CORS가 성공해도 WebView가 교차 사이트 쿠키를 저장·전송하는지는 실기기에서 별도로 확인합니다.

## Push configuration — HASHI-302

- 서버가 사용하는 Firebase 프로젝트에 `kr.hashi.app` Android/iOS 앱을 등록합니다. Android `google-services.json`, iOS `GoogleService-Info.plist`를 EAS 프로젝트의 파일형 환경변수 `GOOGLE_SERVICES_JSON`, `GOOGLE_SERVICE_INFO_PLIST`에 등록합니다. 기존 QA 프로필은 `preview`, 운영 프로필은 `production` 환경을 사용합니다. 파일과 인증 키는 저장소에 커밋하지 않습니다.
- 로컬 native 빌드에서는 `apps/mobile/.env.local`에 해당 파일의 경로를 설정합니다. 한 플랫폼만 준비했다면 `HASHI_NATIVE_PLATFORM=ios` 또는 `android`도 지정합니다. 실제 Firebase 설정이 없는 플랫폼은 RNFB autolinking과 APNs entitlements를 제외하고 푸시 상태를 미설정으로 반환합니다.
- EAS CLI는 로컬 설정과 iOS entitlement를 계산할 때 dotenv 자동 로딩을 끄고, EAS `Secret` 파일 변수는 원격 빌더에서만 읽을 수 있습니다. 따라서 파일 변수 등록만으로 로컬 서명 준비가 완료되지는 않습니다. `apps/mobile`에서 아래처럼 로컬 경로를 export한 뒤 EAS 빌드 명령을 실행하고, `pnpm dlx eas-cli@latest config --platform ios --profile testflight --json`의 `appConfig.extra.notificationPushPlatforms`에 `ios`가 포함되는지 확인합니다. 일반 `expo config` 검사만으로 EAS CLI의 설정을 검증하지 않습니다.

  ```sh
  set -a
  source .env.local
  set +a
  ```

- iOS 앱 ID `kr.hashi.app`에는 Apple Developer의 Push Notifications capability가 활성화되어 있어야 하며, 배포 provisioning profile도 이를 반영해 갱신해야 합니다. 기존 프로파일에 `aps-environment`가 없으면 Firebase 파일 등록에 성공해도 Xcode 서명 단계에서 실패합니다. 비대화형 EAS 빌드는 capability 동기화를 건너뛰므로 최초 설정은 Apple Developer와 서명 준비 단계에서 확인합니다. 앱 ID에 이미 있는 다른 capability는 보존합니다.
- Firebase 담당자는 Apple Developer 권한자가 준비한 APNs 인증키·Key ID·Team ID를 Firebase에 연결합니다. EAS의 앱 서명/스토어 제출 키와 Firebase의 APNs 연결은 각각 확인해야 합니다.
- RNFB App/Messaging 27.2.0, Expo Notifications 58.1, expo-application을 사용합니다. iOS는 dynamic frameworks로 구성하며, Firebase 파일을 추가하거나 native dependency가 바뀐 뒤에는 새 네이티브 앱 빌드를 설치합니다. 기존 바이너리에 JS만 업데이트해서 FCM 지원을 추가할 수 없습니다.
- 설치 ID·권한·브리지·로그인/로그아웃은 코드 테스트로 확인합니다. 실제 FCM 토큰·백그라운드 수신은 Firebase 설정과 물리 기기로 별도 검증합니다. HASHI-305는 설정 API와 최초 동의를, HASHI-306은 수신·클릭을 연결합니다. HASHIPush/1과 hashi:push:v1은 문서별 ready/ack로 RN의 메모리 보류 클릭을 인증 복원 후 재전달합니다. 실행 중에는 개인정보가 없는 일반 안내 배너를 제공하고, OS가 표시한 백그라운드 알림을 중복 표시하지 않습니다. 실제 수신·기기 종료/재설치·권한 상태별 동작은 Firebase/APNs 설정과 새 네이티브 빌드로 확인합니다.

## iOS Apple Login

- `development`과 `ios-qa`는 dev API, `ios-production`은 운영 웹과 운영 API에서 Apple 로그인을 활성화합니다. 로컬 Metro는 `EXPO_PUBLIC_APPLE_LOGIN_ENABLED=1`로 직접 켜고 dev API를 사용합니다. Android, 일반 웹, QA용 TestFlight 프로필의 노출 조건은 변경하지 않습니다.
- 개발·QA 앱의 비로그인 화면에서 Apple 인증을 시작합니다. 앱은 `POST /api/v1/auth/app/apple/login`에 일회용 `authorizationCode`만 보냅니다. 기존 회원은 앱 세션을 저장한 뒤 기존 WebView 코드 교환·재발급·로그아웃과 기기 등록을 사용합니다. Apple 로그인도 카카오와 같은 미확인 로그아웃 정리 경로를 통과하며, 정리가 완료되기 전에는 Apple 인증과 새 기기 등록을 시작하지 않습니다. 미가입자는 유효한 가입 토큰을 받았을 때만 기존 프로필 생성 화면(`/profile/new`)으로 이동합니다.
- `HASHIAppleAuth/1`은 Apple 로그인 지원, `HASHIAppleOnboarding/1`은 가입 API 중계 지원을 나타냅니다. 로그인만 지원하는 기존 QA 앱은 기존 회원 로그인을 유지하고 미가입자에게는 업데이트를 안내합니다.
- Apple 온보딩 토큰과 현재 가입의 입력 초안·문자 인증 상태는 앱 메모리에만 보관합니다. 프로필 생성 WebView가 다시 로드되면 앱이 `GET /api/v1/auth/me`로 확인한 뒤 현재 가입의 초안과 인증 상태를 전달합니다. 토큰, 문자 본문, 선택한 사진 파일은 복원 메시지에 포함하지 않습니다. 인증 상태는 같은 번호의 서버 응답으로만 갱신합니다. 가입 완료·만료·로그아웃·새 로그인 시 초안을 폐기하며, 일시 오류에는 보존합니다. 앱 프로세스를 종료하면 Apple 인증부터 다시 시작합니다.
- 휴대폰 인증이 켜진 환경에서는 Apple 가입의 문자 인증 요청·확인도 같은 프로필 생성 브리지로 전달합니다. 앱은 두 요청에 Apple 가입 토큰을 붙이고, 웹·카카오는 기존 온보딩 쿠키를 사용합니다. 문자 앱은 발급 응답이 유효할 때만 열리며 사용자가 직접 보내야 합니다. Apple 가입은 앱 복귀 시 프로필 생성 WebView에서 대기 중인 요청을 한 번 자동 확인하고, 미수신이면 수동으로 다시 확인할 수 있습니다.
- 사용 가능 여부, 초대 코드, 프로필 이미지 업로드 URL 발급 및 가입 완료 요청은 신뢰된 프로필 생성 WebView에서만 앱으로 전달합니다. 앱이 기존 API에 가입 토큰을 붙입니다. 입력 변경으로 취소된 사용 가능 여부·초대 코드 검사는 앱 요청도 취소하며 가입 완료를 기다리게 하지 않습니다. 가입 완료 뒤 첫 교환 코드 발급이나 WebView 교환만 실패하면 가입 요청을 다시 보내지 않고 저장된 앱 세션에서 새 교환 코드를 요청합니다. 자동 복구까지 실패하면 프로필 생성 화면에서 완료를 다시 눌러 WebView 연결을 재시도할 수 있습니다. 웹·카카오의 가입 및 휴대폰 인증 흐름은 변경하지 않습니다.
- Apple 인가 코드는 공백이 아닌 최대 4096자의 문자열만 전송합니다. 인증 실패·기기 한도·엔드포인트 미활성화·서버 장애는 서버 코드에 맞는 안내를 표시합니다. WebView에는 정해진 실패 사유만 전달하며 서버 메시지나 인증 값은 전달하지 않습니다. 요청 타임아웃을 포함해 실패한 코드를 자동으로 재전송하지 않습니다.
- Apple Developer의 `kr.hashi.app` App ID에서 Sign in with Apple을 활성화하고 필요한 프로비저닝 프로필을 갱신합니다. entitlement는 공통 iOS 설정에 두고 기능 노출만 프로필별로 제한합니다. 이미 Apple 인증 모듈이 포함된 개발 빌드는 Metro로 검증할 수 있습니다. 운영은 서버에서 Apple 인증을 활성화한 뒤 `ios-production` 출시 후보로 로그인과 WebView 세션을 검증합니다.
- App ID에 연결된 Sign in with Apple 키의 Team ID·Key ID를 서버팀과 확인합니다. `.p8`은 서버팀이 지정한 비밀 전달 경로로만 전달하고 앱, EAS 환경변수, 저장소에는 넣지 않습니다. 웹 가입용 Services ID와 Return URL은 이 흐름에서 사용하지 않습니다.
- 서버의 dev Apple API 활성화와 Apple 연동 기존 테스트 계정이 준비되면 iPhone에서 로그인 취소·재시도, WebView 세션 연결, 앱 재실행·재발급, 로그아웃 및 기존 카카오 로그인을 확인합니다. 일반 웹·Android에서 Apple 버튼이 표시되지 않는지도 확인합니다.

## iOS QA

등록된 iPhone에서 Metro 없이 QA 웹을 확인할 때는 `apps/mobile`에서 `pnpm dlx eas-cli@latest build --platform ios --profile ios-qa`를 실행합니다. 빌드 완료 후 등록된 기기에서 EAS 설치 링크를 열면 됩니다. 이 빌드는 TestFlight나 App Store에 업로드하지 않습니다.

## TestFlight

`testflight` 프로필은 QA 웹을 연결한 iOS 스토어용 빌드를 만듭니다. EAS 팀 프로젝트는 `@jyeon03s-team/hashi-mobile`이며, 업로드 대상은 App Store Connect의 HASHI 앱(`kr.hashi.app`)입니다. 빌드와 업로드는 필요할 때 `apps/mobile`에서 각각 실행합니다.

이 프로필은 기존 `vercel.app` QA 주소와 dev API를 사용하며, WebView의 교차 사이트 쿠키 동작에 의존하므로 RN 로그인 QA 대상으로 사용하지 않습니다. 로그인 검증은 `ios-qa` 또는 `development`에서 진행합니다.

```sh
pnpm dlx eas-cli@latest build --platform ios --profile testflight
pnpm dlx eas-cli@latest submit --platform ios --profile testflight
```

Apple의 빌드 처리가 끝나면 App Store Connect의 `HASHI 내부 테스트` 그룹에 빌드를 추가합니다. 이 프로필은 운영 웹 배포나 App Store 심사 제출에 사용하지 않습니다.

### RN 통합 QA용 TestFlight

`ios-qa-testflight`는 `qa-internal`의 `https://mobile-qa.hashi.kr` 및 dev API를 사용하고, TestFlight에 업로드할 스토어 서명 빌드를 생성합니다. UDID 등록 없이 테스트할 때 사용하며, 설치하려는 Apple 계정은 기존 `HASHI 내부 테스트` 그룹에 포함되어 있어야 합니다. 카카오 키와 Firebase 파일은 `preview` 환경을 사용하고, 위 Push configuration의 로컬 파일 경로 export 및 APNs 서명 조건도 동일하게 적용합니다.

```sh
pnpm dlx eas-cli@latest build --platform ios --profile ios-qa-testflight
pnpm dlx eas-cli@latest submit --platform ios --profile ios-qa-testflight --no-auto-testflight-setup
```

이 프로필의 제출 대상은 기존 내부 테스트 그룹이며, App Store 심사나 공개 배포를 수행하지 않습니다. 앱 빌드와 QA 웹의 커밋을 함께 기록하고 로그인·로그아웃 재시도·알림 권한·실행 상태별 수신과 클릭을 검증합니다.

## Android QA

`android-qa` 프로필은 동일한 EAS 팀 프로젝트에서 QA 웹을 연결한 APK를 만듭니다. 패키지 이름은 `kr.hashi.app`이며, 빌드는 `apps/mobile`에서 실행합니다.

```sh
pnpm dlx eas-cli@latest build --platform android --profile android-qa
```

빌드가 끝나면 EAS 빌드 페이지를 Android 기기에서 열고 APK를 내려받아 설치합니다. APK 직접 설치에는 Google Play Console 등록이나 신원 승인이 필요하지 않습니다. 이 프로필은 Play 스토어 제출용이 아닙니다.

iOS·Android 서명은 EAS에서 관리합니다. 별도로 내려받은 서명 키나 `credentials.json`은 커밋하지 않습니다.

## Verify

- 설치형 QA 앱의 홈·탭·식당 상세 뒤로가기는 [모바일 스모크 테스트](../../apps/mobile/e2e/README.md)로 별도 검증합니다.
- `pnpm verify`는 모바일 lint, 타입 검사, URL 처리 테스트 및 iOS/Android JS 번들 생성을 포함합니다.
- Expo Go에서는 같은 네트워크에서 QR을 열거나, Android 에뮬레이터가 켜져 있을 때 개발 서버에서 `a`를 눌러 웹 첫 화면을 확인합니다. SDK 호환 Expo Go가 필요합니다.
- 스플래시 이미지, 유지 시간과 페이드아웃은 Expo Go에서 확인하지 않고 iOS/Android 릴리스 빌드의 최초 실행에서 확인합니다.
- `pnpm build:mobile`은 JS 번들을 생성하며 설치용 바이너리를 만들지 않습니다.

## Push reception and navigation — HASHI-306

- FCM data의 notificationId/type/targetId만 정규화하여 웹에 전달하며 제목·본문·토큰·임의 URL을 브리지나 영속 저장소에 보관하지 않습니다. 개인 소식 15종과 notificationId 없는 SERVICE_NOTICE 공지 targetId를 구분합니다.
- RN은 실행 중/백그라운드/종료 후 알림 클릭을 수집하고 최신 클릭을 웹 완료 ACK까지 메모리에 유지합니다. cold-start와 opened 중복, 이전 문서 ACK, 최신 클릭을 덮는 과거 ACK를 차단합니다. 명시적 로그아웃은 이전 보류 클릭과 배너를 지웁니다.
- AuthSessionRestoreGate 하위의 NativePushListener가 회원 세션의 목록·홈 미읽음을 갱신합니다. 비회원 클릭은 기존 소식 로그인 화면으로 보내고 로그인 후 다시 전달합니다. 읽음과 현재 대상 확인은 알림함의 같은 선택 로직을 사용합니다.
- 성공/명시적 닫기 시 원래 history의 클릭 의도를 제거하므로 뒤로/앞으로 돌아와 자동 이동하지 않습니다. 실패는 자동 성공 ACK하지 않고 다시 시도하거나 소식 목록으로 돌아갈 수 있게 합니다.
- 입금 안내는 HASHI-308 화면에 연결하고, 예약 대안은 기존 소식 resolver의 준비 중 경로를 사용합니다. 푸시 클릭은 소식 알림과 같은 목적지 해석을 사용합니다.

SERVICE_NOTICE 수신은 공지 캐시만 갱신하며 회원·비회원 모두 기존 공개 공지 상세로 이동합니다. 개인 소식 읽음 API는 호출하지 않습니다. 웹은 상세 성공 또는 명시적 닫기·404 목록 복귀 후에만 ACK하고, 조회 실패는 현재 문서의 보류 클릭으로 유지해 재시도합니다. ready 이전 수신도 공지·소식 scope를 각각 전달하며, scope가 없는 구버전 수신 이벤트는 개인 소식으로 처리합니다.
