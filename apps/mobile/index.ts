import { registerRootComponent } from 'expo'

import { App } from './App'
import { registerBackgroundPush } from './src/features/notifications/nativePushProvider'

try {
  registerBackgroundPush()
} catch {
  // A configured Expo Go / old development binary still needs a native rebuild.
  console.warn('HASHI native push initialization unavailable')
}

registerRootComponent(App)
