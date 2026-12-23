import { DarkTheme, DefaultTheme, type Theme } from 'expo-router/react-navigation';

// Paleta Aequo (ADR-010). Debe coincidir con las variables de global.css.
const PALETTE = {
  white: '#FFFFFF',
  yellow: '#FFD300',
  gray: '#757B81',
  graphite: '#262B32',
  black: '#090C11',
};

/** Colores reales (no clases) para las gráficas SVG, que no leen las variables de global.css. */
// El gris de la paleta (#757B81) da 4,28:1 sobre blanco; este derivado más oscuro llega a AA (igual que --muted-foreground)
const MUTED_TEXT_LIGHT = '#686E73';

export function chartColors(scheme: 'light' | 'dark' | null | undefined) {
  const dark = scheme === 'dark';
  return {
    accent: PALETTE.yellow,
    secondaryText: dark ? '#A6A9AE' : MUTED_TEXT_LIGHT,
    lines: dark ? PALETTE.graphite : '#E3E4E6',
    background: dark ? PALETTE.black : PALETTE.white,
    // Los segmentos de la dona se turnan entre estos tonos de la paleta
    series: [PALETTE.yellow, dark ? PALETTE.white : PALETTE.graphite, PALETTE.gray],
  };
}

export const NAV_THEME: Record<'light' | 'dark', Theme> = {
  light: {
    ...DefaultTheme,
    colors: {
      background: PALETTE.white,
      border: '#E3E4E6',
      card: PALETTE.white,
      notification: '#EF4444',
      primary: PALETTE.yellow,
      text: PALETTE.black,
    },
  },
  dark: {
    ...DarkTheme,
    colors: {
      background: PALETTE.black,
      border: PALETTE.graphite,
      card: PALETTE.graphite,
      notification: '#EF4444',
      primary: PALETTE.yellow,
      text: PALETTE.white,
    },
  },
};
