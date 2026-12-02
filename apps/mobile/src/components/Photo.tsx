import { Image, type ImageProps } from 'expo-image'

/** Bundled photos used by the mock API (`mock://name`). Real URLs are passed through untouched. */
const LOCAL = {
  affo: require('../../assets/img/affo.png'),
  balade: require('../../assets/img/balade.png'),
  cafe: require('../../assets/img/cafe.png'),
  chloe: require('../../assets/img/chloe.png'),
  dan: require('../../assets/img/dan.png'),
  diner: require('../../assets/img/diner.png'),
  jaad: require('../../assets/img/jaad.png'),
  lilou: require('../../assets/img/lilou.png'),
} as const

export const INTRO_SLIDES = [
  require('../../assets/img/intro-0.png'),
  require('../../assets/img/intro-1.png'),
  require('../../assets/img/intro-2.png'),
  require('../../assets/img/intro-3.png'),
  require('../../assets/img/intro-4.png'),
  require('../../assets/img/intro-5.png'),
  require('../../assets/img/intro-6.png'),
] as const

export function resolvePhoto(uri: string | null | undefined): ImageProps['source'] {
  if (!uri) return undefined
  if (uri.startsWith('mock://')) return LOCAL[uri.slice(7) as keyof typeof LOCAL] ?? LOCAL.jaad
  return { uri }
}

/** Decorative photo: hidden from screen readers unless a label is given. */
export function Photo({ uri, source, accessibilityLabel, style, placeholderColor = '#ccc', ...rest }: ImageProps & { uri: string | null | undefined; placeholderColor?: string }) {
  return (
    <Image
      {...rest}
      source={source ?? resolvePhoto(uri)}
      contentFit="cover"
      style={[{ backgroundColor: placeholderColor }, style]}
      accessible={!!accessibilityLabel}
      accessibilityLabel={accessibilityLabel}
      accessibilityIgnoresInvertColors
    />
  )
}
