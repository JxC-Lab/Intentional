// Per-weight imports: the package index bundles all 18 Montserrat files; the app uses 4.
import { Montserrat_400Regular } from '@expo-google-fonts/montserrat/400Regular'
import { Montserrat_500Medium } from '@expo-google-fonts/montserrat/500Medium'
import { Montserrat_600SemiBold } from '@expo-google-fonts/montserrat/600SemiBold'
import { Montserrat_700Bold } from '@expo-google-fonts/montserrat/700Bold'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useFonts } from 'expo-font'
import { Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useEffect, useState } from 'react'
import { Platform, View } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { useMe } from '@/api/hooks'
import { ThemeProvider, useTheme, useThemeController } from '@/design-system'
import { SessionProvider, useSession } from '@/features/session/SessionProvider'

void SplashScreen.preventAutoHideAsync()

export default function RootLayout() {
  const [fontsLoaded] = useFonts({ Montserrat_400Regular, Montserrat_500Medium, Montserrat_600SemiBold, Montserrat_700Bold })
  const [queryClient] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 30_000 } } }))

  useEffect(() => {
    if (fontsLoaded) void SplashScreen.hideAsync()
  }, [fontsLoaded])

  if (!fontsLoaded) return null
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <SessionProvider>
            <RootNavigator />
          </SessionProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  )
}

/** Applies the theme saved on the profile (`users.theme`) once signed in. */
function ThemeSync() {
  const { data: me } = useMe()
  const { setThemeName } = useThemeController()
  useEffect(() => {
    if (me) setThemeName(me.theme)
  }, [me, setThemeName])
  return null
}

function RootNavigator() {
  const { status } = useSession()
  const theme = useTheme()
  if (status === 'loading') return null
  const signedIn = status === 'signedIn'

  const stack = (
    <>
      <StatusBar style={theme.dark ? 'light' : 'dark'} />
      {signedIn && <ThemeSync />}
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.colors.bg } }}>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="index" />
          <Stack.Screen name="login" />
          <Stack.Screen name="verify" />
        </Stack.Protected>
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="welcome/profile" options={{ gestureEnabled: false }} />
          <Stack.Screen name="welcome/friends" />
          <Stack.Screen name="chat/[id]" />
          <Stack.Screen name="ensemble/[id]" options={{ presentation: 'fullScreenModal' }} />
        </Stack.Protected>
        <Stack.Screen name="i/[token]" />
      </Stack>
    </>
  )

  // Web preview: keep the phone proportions of the mockups on large screens.
  if (Platform.OS !== 'web') return stack
  return (
    <View style={{ flex: 1, alignItems: 'center', backgroundColor: theme.dark ? '#000' : '#E9E6E3' }}>
      <View style={{ flex: 1, width: '100%', maxWidth: 430, overflow: 'hidden' }}>{stack}</View>
    </View>
  )
}
