import { WarningTriangleLightIcon } from '@hashi/hds-icons'
import type { ReactElement } from 'react'

export const WarningToastBridgeIcon: (props: {
  bridgeId: 'map-toast-warning' | 'search-toast-warning'
}) => ReactElement = () => <WarningTriangleLightIcon aria-hidden="true" />
