// Preparación de Jest (la importa `setup/idioma.ts`). La app monta `FeedbackProvider` en `app/_layout.tsx`
// (criteria/26-save-feedback.md, «Lo que fijan las pruebas»); las pruebas pintan pantallas y hojas sueltas, así que
// aquí se envuelve todo `render` con ese mismo proveedor (ver `./with-feedback`).
jest.mock('@testing-library/react-native', () => {
  const actual = jest.requireActual('@testing-library/react-native');
  const render = (ui: unknown, options?: unknown) =>
    actual.render(ui, require('./with-feedback').withFeedback(options));
  // Accesos y no una copia: `screen` cambia con cada `render`. Enumerables: `expo-router/testing-library` los copia
  const mocked = {};
  Object.defineProperty(mocked, '__esModule', { value: true });
  for (const key of Object.keys(actual)) {
    Object.defineProperty(mocked, key, {
      enumerable: true,
      get: () => (key === 'render' ? render : actual[key]),
    });
  }
  return mocked;
});
