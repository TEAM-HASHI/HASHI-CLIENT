import { SvgXml, type SvgProps } from 'react-native-svg'
import { nativeIconXml } from './artwork'

type IconProps = { size?: number; accessible?: boolean }
type MonochromeIconProps = IconProps & { color?: SvgProps['color'] }

const monochrome = (xml: string, defaultColor = '#273033') =>
  function MonochromeIcon({
    size = 24,
    accessible = false,
    color = defaultColor,
  }: MonochromeIconProps) {
    return (
      <SvgXml
        xml={xml}
        width={size}
        height={size}
        accessible={accessible}
        color={color}
      />
    )
  }

const fixed = (xml: string) =>
  function FixedColorIcon({ size = 26, accessible = false }: IconProps) {
    return (
      <SvgXml xml={xml} width={size} height={size} accessible={accessible} />
    )
  }

export const HomeIcon = monochrome(nativeIconXml.home)
export const SaveIcon = monochrome(nativeIconXml.save)
export const MapIcon = monochrome(nativeIconXml.map)
export const MyIcon = monochrome(nativeIconXml.my)
export const SearchIcon = monochrome(nativeIconXml.search)
export const LinkIcon = monochrome(nativeIconXml.link, '#fff')
export const CopyIcon = monochrome(nativeIconXml.copy)
export const CheckIcon = monochrome(nativeIconXml.check)
export const WarningTriangleLegacyIcon = fixed(
  nativeIconXml['warning-triangle-legacy'],
)
export const WarningTriangleLightIcon = fixed(
  nativeIconXml['warning-triangle-light'],
)
export const WarningTriangleDarkIcon = fixed(
  nativeIconXml['warning-triangle-dark'],
)

export const MyReservationIcon = ({
  size = 24,
  accessible = false,
  selected = true,
}: IconProps & { selected?: boolean }) => (
  <SvgXml
    xml={nativeIconXml['my-reservation']}
    width={size}
    height={size}
    accessible={accessible}
    color={selected ? '#273033' : '#b3b3b3'}
  />
)
