import { getLocales } from 'expo-localization';

export type Language = 'es' | 'en';

/** Inglés solo si es el idioma principal del dispositivo; cualquier otro usa español (RF-47). */
export function deviceLanguage(): Language {
  return getLocales()[0]?.languageCode === 'en' ? 'en' : 'es';
}

/** El de la app: se decide una vez, al abrirla (un cambio en el dispositivo aplica al abrirla de nuevo). */
export const LANGUAGE = deviceLanguage();
