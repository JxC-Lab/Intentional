import { Text as RNText, type TextProps, type TextStyle } from 'react-native'
import { useTheme } from './ThemeProvider'
import { fonts, type FontWeight, type Palette } from './theme'

export interface TxtProps extends TextProps {
  size?: number
  weight?: FontWeight
  color?: keyof Palette
  align?: TextStyle['textAlign']
  lineHeight?: number
}

/** Montserrat text. Respects Dynamic Type / Android font scale, capped so layouts stay usable. */
export function Txt({ size = 14, weight = '500', color = 'text', align, lineHeight, style, maxFontSizeMultiplier = 1.8, ...rest }: TxtProps) {
  const { colors } = useTheme()
  return (
    <RNText
      {...rest}
      maxFontSizeMultiplier={maxFontSizeMultiplier}
      style={[{ fontFamily: fonts[weight], fontSize: size, color: colors[color], textAlign: align, lineHeight }, style]}
    />
  )
}
