import Svg, { Circle, Path, Rect } from 'react-native-svg'

/** Icons redrawn from the mockup SVGs (same viewBoxes and paths). */
interface P {
  size?: number
  color: string
  fill?: string
}

export const PlusIcon = ({ size = 24, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round"><Path d="M12 4v16M4 12h16" /></Svg>
)

// Design v2 (Lucide-style, stroke 2)
export const CalendarIcon = ({ size = 22, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><Rect x={3} y={4} width={18} height={18} rx={2} /><Path d="M16 2v4M8 2v4M3 10h18" /></Svg>
)

export const BellOutlineIcon = ({ size = 22, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><Path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><Path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" /></Svg>
)

export const ChevronLeftIcon = ({ size = 24, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><Path d="M15 18l-6-6 6-6" /></Svg>
)

export const UsersIcon = ({ size = 13, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2}><Path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><Circle cx={9} cy={7} r={4} /><Path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8" /></Svg>
)

export const BellIcon = ({ size = 26, color }: P) => (
  <Svg width={size} height={(size * 22) / 26} viewBox="0 0 24 20" fill={color}><Path d="M1 13a11 11 0 0 1 22 0z" /><Path d="M8.5 15.2h7a3.5 3.5 0 0 1-7 0z" /></Svg>
)

export const HourglassIcon = ({ size = 18, color, strokeWidth = 2.4 }: P & { strokeWidth?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth}>
    <Path d="M5 22h14M5 2h14M17 22v-4.2a2 2 0 0 0-.6-1.4L12 12l-4.4 4.4a2 2 0 0 0-.6 1.4V22M7 2v4.2a2 2 0 0 0 .6 1.4L12 12l4.4-4.4a2 2 0 0 0 .6-1.4V2" />
  </Svg>
)

export const PinIcon = ({ size = 12, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2}><Path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z" /><Circle cx={12} cy={10} r={3} /></Svg>
)

export const PinFilledIcon = ({ size = 34, color, fill }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}><Path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z" /><Circle cx={12} cy={10} r={3} fill={fill} /></Svg>
)

export const ClockIcon = ({ size = 12, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2}><Circle cx={12} cy={12} r={10} /><Path d="M12 6v6l4 2" /></Svg>
)

export const DocIcon = ({ size = 12, color, fill }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
    <Path d="M6 2h8l6 6v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z" />
    {fill ? <Path d="M9 13h6M9 17h6" stroke={fill} strokeWidth={2} /> : null}
  </Svg>
)

export const PersonIcon = ({ size = 12, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2}><Path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><Circle cx={9} cy={7} r={4} /></Svg>
)

export const PeopleIcon = ({ color, fill }: P) => (
  <Svg width={36} height={32} viewBox="0 0 36 32" fill="none" stroke={color} strokeWidth={1.4}>
    <Circle cx={13} cy={9} r={6} /><Circle cx={18} cy={9} r={6} fill={fill} /><Path d="M2 31a11 11 0 0 1 22 0zM8 31a11 11 0 0 1 22 0" fill={fill} />
  </Svg>
)

export const MapIcon = ({ size = 54, color, fill }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}><Path d="M3 21l6-5 12 5-4-9z" /><Circle cx={8} cy={7} r={5} /><Circle cx={8} cy={7} r={2} fill={fill} /></Svg>
)

export const SortIcon = ({ width = 12, height = 14, color }: { width?: number; height?: number; color: string }) => (
  <Svg width={width} height={height} viewBox="0 0 12 16" fill="none" stroke={color} strokeWidth={1.8}><Path d="M2 6l4-4 4 4M2 10l4 4 4-4" /></Svg>
)

export const CheckIcon = ({ size = 22, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={3.5} strokeLinecap="round"><Path d="M4 13l5 5L20 5" /></Svg>
)

export const CrossIcon = ({ size = 20, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={3} strokeLinecap="round"><Path d="M5 5l14 14M19 5L5 19" /></Svg>
)

export const CalendarCheckIcon = ({ size = 20, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2}><Rect x={3} y={4} width={18} height={17} rx={2} /><Path d="M3 9h18M8 2v4M16 2v4M9 15l2 2 4-4" /></Svg>
)

export const SendIcon = ({ size = 18, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}><Path d="M3 11l18-8-8 18-2-8z" /></Svg>
)

export const PaperPlaneIcon = ({ color }: P) => (
  <Svg width={28} height={26} viewBox="0 0 28 26" fill={color}><Path d="M2 1l25 12L2 25l4-12z" /></Svg>
)

export const AddIcon = ({ size = 24, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" stroke={color} strokeWidth={1.5}><Path d="M12 2v20M2 12h20" /></Svg>
)

// Tab bar
export const HomeIcon = ({ color }: P) => (
  <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round"><Path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z" /></Svg>
)
export const CompassIcon = ({ color }: P) => (
  <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2}><Circle cx={12} cy={12} r={10} /><Path d="M16.2 7.8l-2.1 6.3-6.3 2.1 2.1-6.3z" /></Svg>
)
/** Livre ouvert (onglet Réservations). */
export const BookIcon = ({ color }: P) => (
  <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><Path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" /><Path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" /></Svg>
)
export const ChatIcon = ({ color }: P) => (
  <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round"><Path d="M7.9 20A9 9 0 1 0 4 16.1L2 22z" /></Svg>
)
export const ProfileIcon = ({ color }: P) => (
  <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2}><Circle cx={12} cy={12} r={9} /></Svg>
)
