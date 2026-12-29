import Svg, { Path, Circle, Rect } from 'react-native-svg';

const paths = {
  user: [<Circle key="c" cx="12" cy="8" r="4" />, <Path key="p" d="M4 21c0-4 4-6 8-6s8 2 8 6" />],
  plus: [<Path key="p" d="M12 5v14M5 12h14" />],
  check: [<Path key="p" d="M5 12.5l4.5 4.5L19 7.5" />],
  x: [<Path key="p" d="M6 6l12 12M18 6L6 18" />],
  minus: [<Path key="p" d="M5 12h14" />],
  swap: [<Path key="p" d="M7 4L3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7" />],
  disc: [<Path key="a" d="M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18z" />, <Path key="b" d="M12 10a2 2 0 1 0 0 4a2 2 0 1 0 0-4z" />],
  chevronRight: [<Path key="p" d="M9 6l6 6-6 6" />],
  chevronLeft: [<Path key="p" d="M15 6l-6 6 6 6" />],
  arrowUp: [<Path key="p" d="M12 19V5M6 11l6-6 6 6" />],
  arrowDown: [<Path key="p" d="M12 5v14M6 13l6 6 6-6" />],
  trash: [<Path key="p" d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />],
  edit: [<Path key="p" d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" />],
  upload: [<Path key="p" d="M12 16V4M7 9l5-5 5 5M5 20h14" />],
  camera: [<Path key="p" d="M4 8h3l2-3h6l2 3h3v11H4z" />, <Circle key="c" cx="12" cy="13" r="3.5" />],
  file: [<Path key="p" d="M14 3H6v18h12V7zM14 3v4h4M9 13h6M9 17h6" />],
  home: [<Path key="p" d="M4 11l8-7 8 7v9h-5v-6H9v6H4z" />],
  list: [<Path key="p" d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" />],
  chart: [<Path key="p" d="M4 20V10M10 20V4M16 20v-7M22 20H2" />],
  search: [<Circle key="c" cx="11" cy="11" r="7" />, <Path key="p" d="M20 20l-4-4" />],
  watch: [<Rect key="r" x="6" y="6" width="12" height="12" rx="3" />, <Path key="p" d="M9 6l1-3h4l1 3M9 18l1 3h4l1-3M12 10v2.5l1.5 1" />],
  clock: [<Circle key="c" cx="12" cy="12" r="9" />, <Path key="p" d="M12 7v5l3 2" />],
  eye: [<Path key="p" d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />, <Circle key="c" cx="12" cy="12" r="3" />],
  eyeOff: [<Path key="p" d="M10.6 5.1A10.4 10.4 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-2.6 3.6M6.6 6.6C3.7 8.4 2 12 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2M3 3l18 18" />],
  mail: [<Path key="p" d="M3 6h18v12H3zM3 7l9 6 9-6" />],
  lock: [<Path key="p" d="M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4" />, <Path key="d" d="M12 15v2" />],
  logout: [<Path key="p" d="M14 4h5v16h-5M10 8l-4 4 4 4M6 12h10" />],
  sun: [<Circle key="c" cx="12" cy="12" r="4" />, <Path key="p" d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />],
  moon: [<Path key="p" d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z" />],
  phone: [<Path key="p" d="M7 3h10v18H7zM11 18h2" />],
  shield: [<Path key="p" d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />, <Path key="c" d="M8.5 12l2.5 2.5 4.5-5" />],
  sparkle: [<Path key="p" d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" />],
} as const;

export type IconName = keyof typeof paths | 'play';

export function Icon({ name, size = 22, color, strokeWidth = 2 }: { name: IconName; size?: number; color: string; strokeWidth?: number }) {
  if (name === 'play') {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden importantForAccessibility="no">
        <Path d="M7 4l13 8-13 8z" fill={color} />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth}
      strokeLinecap="round" strokeLinejoin="round" accessibilityElementsHidden importantForAccessibility="no">
      {paths[name]}
    </Svg>
  );
}

/** Logo de FORJA: barra con discos crecientes. */
export function LogoMark({ size = 48, bg, fg }: { size?: number; bg: string; fg: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessibilityLabel="FORJA">
      <Rect width="100" height="100" rx="24" fill={bg} />
      <Rect x="10" y="46" width="80" height="8" rx="3" fill={fg} />
      <Rect x="22" y="36" width="11" height="28" rx="4" fill={fg} />
      <Rect x="37" y="28" width="11" height="44" rx="4" fill={fg} />
      <Rect x="52" y="20" width="11" height="60" rx="4" fill={fg} />
      <Rect x="67" y="40" width="6" height="20" rx="3" fill={fg} />
    </Svg>
  );
}
