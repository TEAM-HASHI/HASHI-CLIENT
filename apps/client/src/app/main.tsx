import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import * as Sentry from '@sentry/react'
import { ANDROID_NATIVE_INSETS_USER_AGENT } from '@hashi/mobile-webview-protocol'
import { App } from '@/app/App'
import QueryProvider from '@/app/providers/QueryProvider'
import { isHashiApp } from '@/shared/auth/appAuthChannel'
import { initAnalytics } from '@/shared/lib/analytics'
import { initSentry } from '@/shared/lib/sentry'
import '@/app/styles/global.css'

if (isHashiApp()) {
  document.documentElement.dataset.hashiApp = ''
}

if (navigator.userAgent.split(' ').includes(ANDROID_NATIVE_INSETS_USER_AGENT)) {
  document.documentElement.dataset.androidNativeInsets = ''
}

initSentry()
initAnalytics()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Sentry.ErrorBoundary fallback={<p>문제가 발생했습니다.</p>}>
      <QueryProvider>
        <App />
      </QueryProvider>
    </Sentry.ErrorBoundary>
  </StrictMode>,
)
