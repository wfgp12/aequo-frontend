// Preparación de Jest (va en `setupFiles` de jest.config.js). El simulacro de `expo-localization` que trae jest-expo
// responde en-US, y la suite existente espera la app en español (criterios/08-idiomas.md, CA-RF47-06). Un archivo
// que necesite otro idioma simula `expo-localization` por su cuenta, y ese simulacro reemplaza a este.
jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageTag: 'es-CO', languageCode: 'es', regionCode: 'CO' }],
}));
