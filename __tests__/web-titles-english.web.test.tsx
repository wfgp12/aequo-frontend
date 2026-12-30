// Tiene que ir primero (DOM y simulacros de la web)
import { openWeb, setupWebApp } from './helpers/web-app';

// El título de la pestaña en inglés (criteria/17-web-vitals-accesibilidad.md, issue #158).
jest.mock('expo-localization', () => require('./helpers/english').ENGLISH);

setupWebApp();

it.each([
  ['/reports', 'Reports'],
  ['/transactions', 'Transactions'],
])('CA-RNF05-188 en inglés, %s se llama «%s · Aequo»', async (url, name) => {
  await openWeb(url);

  expect(document.title).toBe(`${name} · Aequo`);
});
