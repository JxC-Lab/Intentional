// Real SHA-256 so hashing tests are meaningful.
jest.mock('expo-crypto', () => ({
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  digestStringAsync: async (_alg: string, data: string) => require('crypto').createHash('sha256').update(data).digest('hex'),
}))

jest.mock('react-native-maps', () => {
  const { View } = jest.requireActual('react-native')
  const MapView = (props: object) => <View {...props} />
  return { __esModule: true, default: MapView, Marker: () => null }
})

jest.mock('expo-location', () => ({
  Accuracy: { Balanced: 3 },
  requestForegroundPermissionsAsync: async () => ({ granted: true }),
  getForegroundPermissionsAsync: async () => ({ granted: false }),
  getCurrentPositionAsync: async () => ({ coords: { latitude: 50.6366, longitude: 3.0635, accuracy: 10 } }),
  getLastKnownPositionAsync: async () => null,
  reverseGeocodeAsync: async () => [{ name: 'Brasserie du Nord', street: null, city: 'Lille', district: 'Grand-Place' }],
  watchPositionAsync: async () => ({ remove: () => {} }),
}))

jest.mock('expo-secure-store', () => {
  const store = new Map<string, string>()
  return {
    getItemAsync: async (k: string) => store.get(k) ?? null,
    setItemAsync: async (k: string, v: string) => void store.set(k, v),
    deleteItemAsync: async (k: string) => void store.delete(k),
  }
})

// Empty address book, permission granted: the app falls back to its demo contacts.
jest.mock('expo-contacts', () => ({
  ContactField: { FULL_NAME: 'fullName', PHONES: 'phones' },
  Contact: { getAllDetails: async () => [] },
  getPermissionsAsync: async () => ({ granted: true }),
  requestPermissionsAsync: async () => ({ granted: true }),
}))
