import type { ReactNode } from 'react'
import { Modal, Platform, Pressable, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Txt, useTheme } from '@/design-system'
import { strings } from '@/i18n'
import { Tap } from './ui'

/**
 * Modal sheet replacing the grey popovers of the v1 design (calendar, time, place).
 * iOS: native page sheet. Android / web: bottom sheet over a scrim.
 */
export function Sheet({ visible, title, onClose, children }: { visible: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const { colors } = useTheme()
  const insets = useSafeAreaInsets()
  const ios = Platform.OS === 'ios'

  const content = (
    <View style={{ backgroundColor: colors.surface, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingTop: 16, paddingHorizontal: 20, paddingBottom: Math.max(20, insets.bottom + 8), gap: 14, ...(ios ? { flex: 1 } : null) }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Txt size={16} weight="700" accessibilityRole="header">{title}</Txt>
        <Tap onPress={onClose}><Txt size={14} weight="600" color="accent">{strings.common.close}</Txt></Tap>
      </View>
      {children}
    </View>
  )

  if (ios) {
    return (
      <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
        {content}
      </Modal>
    )
  }
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,.35)' }} onPress={onClose} accessibilityLabel={strings.common.close} />
        <View style={{ maxWidth: 430, width: '100%', alignSelf: 'center' }}>{content}</View>
      </View>
    </Modal>
  )
}
