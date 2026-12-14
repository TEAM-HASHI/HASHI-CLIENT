# Mobile Smoke Test

로그아웃 상태의 HASHI QA 앱에서 홈, 하단 탭, 인기 맛집 목록, 식당 상세,
상세에서 목록으로 복귀까지 확인합니다. 홈 진입·복귀는 큐레이션 배너와 무관한
검색 링크로 확인하고, 상세에서는 목록에서 선택한 식당명을 확인합니다.
Android는 시스템 뒤로가기,
iOS는 화면 왼쪽 가장자리 스와이프를 사용합니다. 앱 데이터를 초기화하지
않으며, 로그인·가입·예약 요청을 제출하지 않습니다.

## 준비

- [Maestro CLI](https://docs.maestro.dev/maestro-cli/how-to-install-maestro-cli)와 Java를 준비합니다.
  Android QA는 Maestro 1.41.0 및 Java 17 조합으로 검증했습니다.
- Android는 에뮬레이터 또는 USB 디버깅이 연결된 테스트 기기에 설치된
  `android-qa` APK를 사용합니다.
- iOS는 Xcode에서 실행 중인 시뮬레이터에 설치할 수 있는 QA 웹 연결용 앱이 필요합니다.
  물리 iPhone용 내부 배포 IPA를 그대로 사용할 수 없고, 물리 iPhone 검증은 수동으로 진행합니다.
- 테스트 앱이 Metro 연결을 기다리는 개발 런처가 아니라 QA 웹으로 기동하고,
  로그아웃 상태인지 확인합니다.
- QA 인기 맛집 목록에 기본 식당인 `프레데릭 카쎌 긴자 미츠코시점`이 없으면
  현재 목록에서 상세를 열 수 있는 식당명으로 `RESTAURANT_NAME`을 지정합니다.
  셀렉터는 정규식이므로 식당명에 정규식 특수 문자가 있으면 이스케이프합니다.

## 실행

저장소 루트에서 다음을 실행합니다. `DEVICE_ID`에는 Android의 `adb devices`
또는 iOS의 `xcrun simctl list devices booted`에서 확인한 ID를 넣습니다.

```sh
flow="$PWD/apps/mobile/e2e/smoke.yaml"
restaurant="${RESTAURANT_NAME:-프레데릭 카쎌 긴자 미츠코시점}"
reports="$(mktemp -d)"
(
  cd "$reports" || exit 1
  maestro --device "$DEVICE_ID" test \
    -e "RESTAURANT_NAME=$restaurant" \
    --format junit --output smoke.xml --debug-output "$reports" "$flow"
)
```

기본 식당을 바꾸려면 실행 전에 `RESTAURANT_NAME='식당명'`을 설정합니다.
실패 시 터미널의 실패 단계, `smoke.xml`, 같은 폴더의 스크린샷·디버그 로그를
함께 확인합니다. 앱 자체가 열리지 않거나 QA API에 문제가 있을 때도 테스트는
실패하므로, 앱 기동과 네트워크 상태를 먼저 확인합니다.

이 테스트는 `pnpm verify` 및 CI와 별도로 실행합니다. 목록에 정상 복귀하는지는
검증하지만 정확한 스크롤 좌표까지 비교하지는 않습니다.
