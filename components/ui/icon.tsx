import { chartColors } from '@/lib/utils/theme';
import { Platform, useColorScheme } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

// Los dibujos que comparten una pantalla y una categoría
const HOME = <Path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z M9 21v-7h6v7" />;
const TAG = (
  <Path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z M7.5 7.5h.01" />
);
const DOTS = (
  <>
    <Circle cx={5} cy={12} r={1.5} fill="currentColor" />
    <Circle cx={12} cy={12} r={1.5} fill="currentColor" />
    <Circle cx={19} cy={12} r={1.5} fill="currentColor" />
  </>
);

/** Los íconos de línea de la app: un solo juego, de 24 × 24, con trazo de 2 y extremos redondeados. */
const ICONS = {
  home: HOME,
  activity: <Path d="M8 6h13 M8 12h13 M8 18h13 M3 6h.01 M3 12h.01 M3 18h.01" />,
  plus: <Path d="M12 5v14 M5 12h14" />,
  check: <Path d="M5 13l4 4L19 7" />,
  chevron: <Path d="M9 6l6 6-6 6" />,
  back: <Path d="M15 6l-6 6 6 6" />,
  up: <Path d="M6 15l6-6 6 6" />,
  down: <Path d="M6 9l6 6 6-6" />,
  alert: (
    <>
      <Circle cx={12} cy={12} r={10} />
      <Path d="M12 7v6 M12 16.5h.01" />
    </>
  ),
  close: <Path d="M6 6l12 12 M18 6L6 18" />,
  calendar: <Path d="M4 6h16v15H4z M4 10h16 M8 3v4 M16 3v4" />,
  reports: <Path d="M5 20v-8 M12 20V5 M19 20v-5 M3 20h18" />,
  more: DOTS,
  categories: TAG,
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
  // Uno por cada clave de ícono de categoría que manda el backend
  'category-TAG': TAG,
  'category-FOOD': <Path d="M7 3v18 M4 3v5a3 3 0 0 0 6 0V3 M17 21V3c-2.5 1.5-3.5 4-3.5 7.5v2H17" />,
  'category-TRANSPORT': (
    <Path d="M6 3h12a2 2 0 0 1 2 2v12H4V5a2 2 0 0 1 2-2z M4 11h16 M7 17v3 M17 17v3 M8 14h.01 M16 14h.01" />
  ),
  'category-HOME': HOME,
  'category-HEALTH': (
    <Path d="M12 20s-8-4.6-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 9c0 6.4-8 11-8 11z" />
  ),
  'category-SALARY': (
    <Path d="M3 6h18v12H3z M12 9.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5z M6.5 12h.01 M17.5 12h.01" />
  ),
  'category-OTHER_EXPENSES': DOTS,
  'category-OTHER_INCOME': (
    <>
      <Circle cx={12} cy={12} r={9} />
      <Path d="M12 8v8 M8 12h8" />
    </>
  ),
  'category-PET': (
    <>
      <Path d="M12 12c-3 0-5.5 3.5-5.5 6 0 2 2 2.5 5.5 2.5s5.5-.5 5.5-2.5c0-2.5-2.5-6-5.5-6z" />
      <Circle cx={5} cy={11} r={1.2} fill="currentColor" />
      <Circle cx={9} cy={6} r={1.2} fill="currentColor" />
      <Circle cx={15} cy={6} r={1.2} fill="currentColor" />
      <Circle cx={19} cy={11} r={1.2} fill="currentColor" />
    </>
  ),
  'category-GIFT': (
    <Path d="M4 11h16v10H4z M3 7h18v4H3z M12 7v14 M12 7C9 1 4 5 8 7 M12 7c3-6 8-2 4 0" />
  ),
  'category-EDUCATION': (
    <Path d="M4 4h6a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4z M20 4h-6a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h6z" />
  ),
  'category-TRAVEL': <Path d="M21 3L3 10l7 4 4 7z M10 14L21 3" />,
  'category-CLOTHING': <Path d="M8 3L3 6l2 4 2-1v12h10V9l2 1 2-4-5-3a4 4 0 0 1-8 0z" />,
  'category-PHONE': <Path d="M7 3h10v18H7z M11 18h2" />,
  'category-LEISURE': <Path d="M3 6h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4z M14 6v12" />,
} as const;

export type IconName = keyof typeof ICONS;

/**
 * `foreground` es el texto principal, `muted` el gris del tema e `inverse` el que contrasta con el fondo oscuro.
 * `destructive` es el rojo de --destructive (global.css), que un SVG no puede leer.
 * `white` e `ink` no cambian con el tema: van sobre fondos que son iguales en claro y en oscuro.
 */
type Tone = 'foreground' | 'muted' | 'inverse' | 'white' | 'ink' | 'destructive';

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
    destructive: scheme === 'dark' ? '#F87171' : '#D32222',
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
