import { Alert, Platform } from 'react-native'

/**
 * Asks to confirm a destructive action. Native: the system alert. Web: `window.confirm`, because
 * react-native-web does not implement `Alert` (the buttons would never show).
 */
export function confirmAction(title: string, message: string, confirmLabel: string, cancelLabel: string): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(typeof window !== 'undefined' && window.confirm(`${title}\n\n${message}`))
  return new Promise(resolve =>
    Alert.alert(title, message, [
      { text: cancelLabel, style: 'cancel', onPress: () => resolve(false) },
      { text: confirmLabel, style: 'destructive', onPress: () => resolve(true) },
    ], { cancelable: true, onDismiss: () => resolve(false) }),
  )
}
