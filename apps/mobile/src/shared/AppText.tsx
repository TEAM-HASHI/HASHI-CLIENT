import {
  Platform,
  Text,
  useWindowDimensions,
  type TextProps,
  type TextStyle,
} from 'react-native'

const variants = {
  subHeader1: { fontSize: 18, fontWeight: '600', includeFontPadding: false },
  header1: { fontSize: 24, fontWeight: '600', includeFontPadding: false },
  caption5: { fontSize: 10, includeFontPadding: false },
  body4: { fontSize: 16, includeFontPadding: false },
  longBody1: { fontSize: 15, lineHeight: 22.5 },
} satisfies Record<string, TextStyle>

type AppTextProps = Omit<TextProps, 'allowFontScaling'> & {
  variant: keyof typeof variants
}

export const AppText = ({ variant, style, ...props }: AppTextProps) => {
  const { fontScale } = useWindowDimensions()
  const isIOS = Platform.OS === 'ios'

  return (
    <Text
      {...props}
      allowFontScaling={!isIOS || fontScale >= 1}
      style={[baseTypography, variants[variant], style]}
    />
  )
}

const baseTypography: TextStyle = {
  fontFamily: 'Pretendard Variable',
  fontWeight: '400',
}
