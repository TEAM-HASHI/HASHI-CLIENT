import {
  WarningTriangleDarkIcon,
  WarningTriangleLightIcon,
} from '@hashi/hds-icons'
import type { ReactElement } from 'react'

export const WarningToastBridgeIcon: (props: {
  bridgeId:
    | 'map-toast-warning'
    | 'search-toast-warning'
    | 'warning-triangle-dark'
}) => ReactElement = ({ bridgeId }) =>
  bridgeId === 'warning-triangle-dark' ? (
    <WarningTriangleDarkIcon aria-hidden="true" />
  ) : (
    <WarningTriangleLightIcon aria-hidden="true" />
  )
