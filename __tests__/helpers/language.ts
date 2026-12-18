import { getLocales } from 'expo-localization';

// Idioma activo de la prueba, para que las ayudas busquen los nombres en el idioma que se ve. No es una prueba:
// Jest solo corre los archivos *.test.ts(x). Por omisión la app está en español (`__tests__/setup/idioma.ts`); un
// archivo en inglés simula `expo-localization` con `require('./helpers/english').ENGLISH`.

export const isEnglish = () => getLocales()[0]?.languageCode === 'en';

/** El texto en el idioma activo. Se evalúa cada vez que se llama, no al cargar el archivo. */
export const say = (spanish: string, english: string) => (isEnglish() ? english : spanish);
