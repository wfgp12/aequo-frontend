// Preparación de Jest (va en `setupFiles` de jest.config.js). El simulacro de `expo-localization` que trae jest-expo
// responde en-US, y la suite existente espera la app en español (criteria/08-idiomas.md, CA-RF47-06). Un archivo
// que necesite otro idioma simula `expo-localization` por su cuenta, y ese simulacro reemplaza a este.
// Los avisos de guardar y eliminar (criteria/26-save-feedback.md)
import './avisos';

jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageTag: 'es-CO', languageCode: 'es', regionCode: 'CO' }],
}));

// Sin SessionProvider cada prueba es una persona distinta: lo que la app recuerde por persona (criteria/16, CA-RF06-159)
// no pasa de una prueba a otra del mismo archivo. Con sesión real no cambia nada.
jest.mock('@/lib/session/session-user', () => {
  const actual = jest.requireActual('@/lib/session/session-user');
  return {
    ...actual,
    useSessionUserId: () =>
      require('react').useContext(actual.SessionUserContext) ??
      `sin-sesion:${expect.getState().currentTestName}`,
  };
});
