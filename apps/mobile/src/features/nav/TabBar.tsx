import type { BottomTabBarProps } from 'expo-router/tabs'
import type { ComponentType } from 'react'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ChatIcon, CompassIcon, HomeIcon, ProfileIcon, TicketIcon } from '@/components/icons'
import { Tap } from '@/components/ui'
import { layout, Txt, useTheme } from '@/design-system'
import { strings } from '@/i18n'

const TABS: Record<string, { label: string; Icon: ComponentType<{ color: string }>; flex: number }> = {
  '(home)': { label: strings.tabs.home, Icon: HomeIcon, flex: 1 },
  discover: { label: strings.tabs.discover, Icon: CompassIcon, flex: 1 },
  reservations: { label: strings.tabs.reservations, Icon: TicketIcon, flex: 1.2 },
  chat: { label: strings.tabs.chat, Icon: ChatIcon, flex: 1 },
  profile: { label: strings.tabs.profile, Icon: ProfileIcon, flex: 1 },
}

/** Floating white pill from the mockups: active tab is an orange capsule with cream label. */
export function TabBar({ state, navigation }: BottomTabBarProps) {
  const { colors } = useTheme()
  const insets = useSafeAreaInsets()
  return (
    <View
      accessibilityRole="tabbar"
      style={{
        position: 'absolute', left: layout.tabBarSide, right: layout.tabBarSide, bottom: Math.max(layout.tabBarBottom, insets.bottom + 8),
        minHeight: layout.tabBarHeight, backgroundColor: colors.surface, borderRadius: 26, flexDirection: 'row', alignItems: 'center', padding: 3,
        shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: 8 }, elevation: 6,
      }}
    >
      {state.routes.map((route, index) => {
        const tab = TABS[route.name]
        if (!tab) return null
        const focused = state.index === index
        const onPress = () => {
          const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true })
          if (!focused && !event.defaultPrevented) navigation.navigate(route.name, route.params)
          else if (focused) navigation.navigate(route.name, { screen: 'index' }) // re-tap pops to the tab's root
        }
        const fg = focused ? colors.onAccent : colors.accent
        return (
          <Tap
            key={route.key}
            onPress={onPress}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={tab.label}
            hitSlop={0}
            style={{ flex: tab.flex, minHeight: 46, borderRadius: 23, backgroundColor: focused ? colors.accent : 'transparent', alignItems: 'center', justifyContent: 'center', gap: 2 }}
          >
            <tab.Icon color={fg} />
            <Txt size={8} weight="700" style={{ color: fg }} maxFontSizeMultiplier={1.3} numberOfLines={1}>{tab.label}</Txt>
          </Tap>
        )
      })}
    </View>
  )
}
