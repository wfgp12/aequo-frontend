import { chartColors } from '@/lib/utils/theme';
import { Platform, useColorScheme } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

/** Los íconos de línea de la app: un solo juego, de 24 × 24, con trazo de 2 y extremos redondeados. */
const ICONS = {
  home: <Path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z M9 21v-7h6v7" />,
  activity: <Path d="M8 6h13 M8 12h13 M8 18h13 M3 6h.01 M3 12h.01 M3 18h.01" />,
  plus: <Path d="M12 5v14 M5 12h14" />,
  check: <Path d="M5 13l4 4L19 7" />,
  chevron: <Path d="M9 6l6 6-6 6" />,
  back: <Path d="M15 6l-6 6 6 6" />,
  up: <Path d="M6 15l6-6 6 6" />,
  down: <Path d="M6 9l6 6 6-6" />,
  close: <Path d="M6 6l12 12 M18 6L6 18" />,
  calendar: <Path d="M4 6h16v15H4z M4 10h16 M8 3v4 M16 3v4" />,
  reports: <Path d="M5 20v-8 M12 20V5 M19 20v-5 M3 20h18" />,
  more: (
    <>
      <Circle cx={5} cy={12} r={1.5} fill="currentColor" />
      <Circle cx={12} cy={12} r={1.5} fill="currentColor" />
      <Circle cx={19} cy={12} r={1.5} fill="currentColor" />
    </>
  ),
  categories: (
    <Path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z M7.5 7.5h.01" />
  ),
  savings: (
    <>
      <Circle cx={12} cy={12} r={9} />
      <Circle cx={12} cy={12} r={5} />
      <Circle cx={12} cy={12} r={1} fill="currentColor" />
    </>
  ),
  cards: (
    <Path d="M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z M2 10h20" />
  ),
  loans: <Path d="M7 7h13 M16 3l4 4-4 4 M17 17H4 M8 13l-4 4 4 4" />,
  budget: <Path d="M12 3a9 9 0 1 0 9 9h-9z M15 3.5V9h5.5A9 9 0 0 0 15 3.5z" />,
  recurring: (
    <Path d="M17 2l4 4-4 4 M3 11V9a3 3 0 0 1 3-3h15 M7 22l-4-4 4-4 M21 13v2a3 3 0 0 1-3 3H3" />
  ),
  contributions: <Path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />,
} as const;

export type IconName = keyof typeof ICONS;

/**
 * `foreground` es el texto principal, `muted` el gris del tema e `inverse` el que contrasta con el fondo oscuro.
 * `white` e `ink` no cambian con el tema: van sobre fondos que son iguales en claro y en oscuro.
 */
type Tone = 'foreground' | 'muted' | 'inverse' | 'white' | 'ink';

/**
 * Un ícono decorativo: no se anuncia (la etiqueta de texto o el nombre accesible del control ya dicen qué es) y
 * toma el color del tema según su `tone`.
 */
export function Icon({
  name,
  size = 24,
  tone = 'foreground',
}: {
  name: IconName;
  size?: number;
  tone?: Tone;
}) {
  const scheme = useColorScheme();
  const colors = chartColors(scheme === 'dark' ? 'dark' : 'light');
  const color = {
    foreground: scheme === 'dark' ? '#FFFFFF' : '#090C11',
    muted: colors.secondaryText,
    inverse: colors.background,
    white: '#FFFFFF',
    ink: '#090C11',
  }[tone];

  return (
    <Svg
      testID={`icon-${name}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      color={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      // El ícono es decorativo. En la web el SVG pasa las propiedades tal cual al DOM
      {...(Platform.OS === 'web'
        ? { 'aria-hidden': true }
        : {
            accessibilityElementsHidden: true,
            importantForAccessibility: 'no-hide-descendants' as const,
          })}
    >
      {ICONS[name]}
    </Svg>
  );
}
