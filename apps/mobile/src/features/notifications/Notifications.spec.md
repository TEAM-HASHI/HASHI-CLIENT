# RN notification foundation — HASHI-302

## Scope / ownership

RN owns installation identity, FCM registration tokens, OS authorization and lifecycle registration. The web may request device metadata, explicit OS authorization or OS settings through `@hashi/mobile-webview-protocol/notifications`. Authentication and FCM tokens are never returned to WebView, logs or history.

HASHI-302 supplies the foundation. Stacked HASHI-305 connects web preference toggles and first consent; foreground banners and push-tap destination routing remain subsequent work. The server's in-app preference and OS permission remain independent.

## Installation identity

- Generate UUID v4 once using expo-crypto; single-flight SecureStore initialization must finish successfully before returning it. Never fall back to a shared/static identifier or browser-generated installation ID.
- Store `{ id, installedAt }` with `AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY`. Reuse after restart and logout. Compare expo-application installation time so an iOS keychain entry from an older installation is replaced after reinstall. Corrupt local metadata is replaced; storage failures propagate and permit retry.

## API Integration Map

| Trigger                                          | API / data                            | Conditions and outcome                                                                                                                                                                                                                                                                                                                                     |
| ------------------------------------------------ | ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| App start, foreground, FCM refresh, bridge state | `PUT /api/v1/notification-devices/me` | `X-Installation-Id`, platform IOS/ANDROID; optional pushToken only with actual granted permission and configured Firebase. Use freshly rotated app authentication whenever a current session exists; guests register without a bearer. The server preserves a guest request's existing member link but ignores its token update when the device is linked. |
| Successful native login / restore                | Same PUT with current app bearer      | Run generation-guarded device work after issuing the WebView code, without delaying its 60-second lifetime or successful authentication. On failure retain a retry intent; foreground/token refresh uses a freshly rotated authenticated session without issuing an unused WebView code. Latest binding attempt owns the retry flag.                       |
| Native logout                                    | `POST /api/v1/auth/app/logout`        | Invalidate queued authenticated registration, drain in-flight client writes, and send the same installation header with the existing refresh body. Preserve installation/preferences. If local metadata lookup fails, still revoke auth and report `logout-unconfirmed`.                                                                                   |
| Web preferences and first consent                | Existing GET/PUT device settings      | HASHI-305 obtains installation ID from the bridge and manages the two independent settings in the web. Native lifecycle registration never sends marketingConsent or pushEnabled.                                                                                                                                                                          |

Native fetch uses HTTPS, credentials:omit, a 10-second HTTP deadline and validated success envelopes/settings. Token acquisition has a separate 10-second bound; failure registers platform metadata without claiming token availability. Endpoint and SDK errors do not appear as a granted permission or a successful current registration.

## Unconfirmed device logout

- A logout HTTP 401 or an already-expired/revoked app session is not proof of device unlink. Return `logout-unconfirmed` until the logout request succeeds and both active credentials and pending cleanup state have been removed locally.
- Keep cleanup-only refresh proof in the separate SecureStore entry `hashi.app.pending-logout.v1`, with the original installation ID and device-only keychain accessibility. Persist it before clearing active authentication. Session expiry during restoration or binding retry uses the same path. This entry is never used for reissue, login or a WebView handoff, and is never returned to the web or logged.
- Retain pending state on logout failure and retry the existing logout endpoint with the original installation header, including after cold restart or a changed current installation ID. Missing, malformed or incomplete cleanup evidence remains unconfirmed. If pending storage fails, preserve available proof behind the logout-intent restore block instead of deleting the only retry information. An unreadable pending record is never overwritten with null or another account's proof. If both persistence writes fail, keep the last durable proof and report failure rather than claim a secured logout.
- While pending state exists, automatic session restoration and lifecycle device registration are blocked. The lifecycle gate also recognizes the fallback logout-intent marker when the pending-proof write failed. Confirmed cleanup writes a distinct `confirmed` intent before removing pending state; authentication restoration remains blocked until a new login. Legacy `1` with no refresh token and no pending record represents completed pre-upgrade logout and permits explicit login; legacy `1` with a remaining refresh token still requires cleanup. New attempts write `pending`, which remains unconfirmed even without proof.
- Device work checks persisted state before permission/token work and again immediately before the HTTP write. An explicit fresh login first retries the previous cleanup and must obtain confirmed unlink and local cleanup before calling Kakao or saving another account's session. Failed cleanup never replaces the previous proof. Current backend 401 behavior can therefore keep fresh login at `logout-unconfirmed` until the backend contract is corrected.
- Pending cleanup requires backend support for idempotent unlink after app-session expiry/revocation, with signature and member/device ownership validation. The frontend does not turn rejection into success and cannot itself remove a server-side member association or guarantee that already-issued push messages stop arriving.

## Permission / FCM lifecycle

- App start and foreground only read authorization. OS prompts occur only for `request-permission`; opening OS settings requires `open-settings`. An open OS dialog never holds the registration/logout queue.
- After an explicit permission prompt completes, check the device generation before acquiring fresh app authentication and registering the current token. Never retain an access token across the OS dialog. State lookup, foreground and FCM refresh use the same authenticated coordinator; successful login binding does not disable later token synchronization. Token lookup and device HTTP work run outside the auth/handoff queue, while the existing device queue and pending-logout checks still serialize and guard writes.
- Support denied, undetermined, granted and iOS provisional/ephemeral authorization; return canAskAgain from the OS. Do not change server consent when OS authorization changes.
- Create the `hashi` Android channel before requesting authorization or fetching a token. Expo and RNFB Android default-channel metadata must match.
- Firebase Messaging 27.2 uses the backend's FCM token contract with `getToken`/`onTokenRefresh`; Installation ID messaging opt-in stays off. These deprecated-but-supported calls are isolated with explicit lint reasons until a coordinated backend migration. App auto-init is off until token acquisition is needed.
- Register the background handler synchronously in the app entry, before root registration. OS-rendered notifications remain OS-owned; the handler does not retain payloads.

## Bridge contract

- Capability: HASHINotifications/1. Channel: hashi:notifications:v1. Actions: get-state, request-permission, open-settings.
- Accept only the configured HTTPS web origin and a valid UUID request/document pair with a bounded future expiry. Drop expired, replayed, malformed and replaced-WebView replies. Existing WebView top-frame protection remains required.
- Reply with installationId, platform, permission, canAskAgain, configured, tokenAvailable, registered. `registered` describes device registration, not a proof of member association. A registration error can return the actual current permission with registered=false.
- Permission lookup/request and OS settings failures return status:error, even if an older granted snapshot exists. Only NotificationRegistrationError carries the current successfully read permission with registered=false.
- The web helper shares pending actions, validates identity/state, drops extra fields, times out and cleans listeners on pagehide. Ordinary browsers/older apps report unsupported instead of fabricating native state.

## Build / external setup

GOOGLE_SERVICES_JSON and GOOGLE_SERVICE_INFO_PLIST are EAS file variables or local file paths. HASHI_NATIVE_PLATFORM=ios/android selects a one-platform local native build; EAS_BUILD_PLATFORM selects the remote target. Unconfigured targets exclude both RNFB modules from autolinking and do not enable APNs/background entitlements. Configured iOS uses dynamic frameworks for RNFB 27 SPM. Existing Kakao/build-properties settings are preserved.

Firebase files and APNs credentials are external setup. Never commit them. Actual Firebase/APNs token issuance, native builds with real configuration, and delivery to physical iOS/Android devices require later QA. Expo Go and an older development binary cannot validate native FCM support.

## Verification / API limits

- Regression: UUID restart/reinstall/concurrency/storage failure, guest/granted/denied/token failure, serialized writes, queued stale binding, post-login permission grant and FCM/foreground/state token updates with authenticated server semantics, fresh authentication after an open OS dialog, permission dialog/logout/account switch, handoff during stalled token lookup, fresh binding retry/overlap, late login/logout, same installation logout header, bridge origin/document/expiry/replay/timeout/unload, and Expo/RNFB build configuration compatibility.
- Run focused mobile and client bridge/auth tests, root ESLint, both typechecks, `pnpm verify`, and Expo autolinking inspection for configured/unconfigured targets.
- Contract was checked against generated types and current server source because live Swagger returned HTTP 404 during implementation. Runtime authenticated API and push delivery still require QA.
- Client queue draining guarantees client-side ordering after observed responses. An aborted/timed-out HTTP request may still commit on the server after logout; the backend must validate the active app session when linking and order device registration against logout to fully prevent late relinking. This is a backend contract follow-up, not a guarantee supplied by AbortController.
- Logout regressions cover actual HTTP401, expiry during restore/binding retry, pending-state persistence and cleanup failures, cold restart with the original installation ID, missing/corrupt proof, explicit fresh login recovery, and blocking lifecycle writes while cleanup is pending. HTTP401 never substitutes for confirmed server unlink and local cleanup.

## First consent — HASHI-305

HASHINotificationConsent/1 capability adds optional boolean consentCompleted to device state and the complete-consent action. The web only starts the production first-run flow when this capability is advertised. Existing HASHINotifications/1 readers remain compatible.

RN stores the completed installation ID in SecureStore with AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY, independently from auth/logout. The installation ID store already detects reinstall by installation time, so retained iOS keychain consent from an older installation does not suppress the new first-run dialog. Only explicit complete-consent writes history; reads and permission requests never mark it complete. Storage failure returns bridge error. Complete-consent uses the current native snapshot without requesting OS authorization or rewriting device preferences. If no snapshot exists, it obtains state through the same authenticated refresh coordinator and pending-logout gates before saving completion.

The web owns GET/PUT settings by X-Installation-Id. Declining before any accept attempt never writes marketing consent or requests OS authorization. After a settings write attempt followed by a permission/completion error, declining writes marketingConsent=false while preserving current pushEnabled; completion waits for this write and failures remain retryable without requesting OS authorization again. Accepting saves the explicit advertising selection independently of OS result, then marks completion. First-consent dialog uses the existing native back interception policy for active alertdialogs.

AppState active emits a payload-free hashi:notification-state-changed event to the current top-frame WebView at the configured origin. Active home/settings observers re-read native state; this covers OS settings return without relying on WebView visibility events.

## HASHI-302 review regressions

- Device lifecycle registration reuses the in-memory app access token until its JWT expiry (30s safety margin). Serialized callers share any necessary rotation. Logout and session retirement discard cached access. HTTP 401 invalidates only the rejected cached bearer; an awaited device action retries once with refreshed authentication. Other network errors retain the access token.
- Regression coverage includes completed legacy logout followed by restart and fresh Kakao login, new pending intent without proof, concurrent reuse and expiry, and rejected access recovery.

## Auth coordinator ownership (HASHI-302)

- Authentication owns persistent logout retry, explicit-login preflight, shared in-flight logout and generation checks. App restore and foreground reuse that coordinator before device registration. The push-reception feature only clears queued deliveries on logout; it does not own another logout state machine.
- Regression coverage includes restart retry with original installation metadata, failed logout blocking a new account, shared explicit logout during login/restore, and stale preflight reads.
