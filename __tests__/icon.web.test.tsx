// Tiene que ir primero: pone el DOM antes de que se cargue react-dom
import './helpers/dom';
import { existsSync } from 'fs';
import { join } from 'path';
import { act } from 'react';

// El ícono en el navegador (criteria/18-qa-findings.md, CA-RNF06-22, issue #167): react-native-web y la versión web
// real de react-native-svg (`elements.web`, que Jest no elige solo), que es la que arma el `<svg>`.
jest.mock('react-native', () => ({
  ...require('react-native-web'),
  TurboModuleRegistry: { get: () => null },
  NativeComponentRegistry: { get: () => 'div' },
  codegenNativeComponent: () => 'div',
  codegenNativeCommands: () => ({}),
}));
jest.mock('react-native-svg', () =>
  jest.requireActual('react-native-svg/lib/commonjs/elements.web'),
);
jest.mock('nativewind/jsx-runtime', () => require('react/jsx-runtime'));
jest.mock('nativewind/jsx-dev-runtime', () => require('react/jsx-dev-runtime'));
jest.mock('nativewind', () => ({
  useColorScheme: () => ({ colorScheme: 'light' }),
  cssInterop: () => undefined,
}));

// Jest resuelve como iPhone: si hay una versión propia para la web, es la que ve el navegador
const webIcon = join(__dirname, '../components/ui/icon.web.tsx');
const { Icon } = existsSync(webIcon) ? require(webIcon) : require('@/components/ui/icon');

const { createRoot } = require('react-dom/client');

it('CA-RNF06-22 en la web el ícono lleva aria-hidden="true" y la consola no avisa de propiedades desconocidas', async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  const container = document.body.appendChild(document.createElement('div'));
  const root = createRoot(container);

  await act(async () => root.render(<Icon name="home" />));

  const svg = container.querySelector('svg');
  const warnings = consoleError.mock.calls
    .filter(([message]) => String(message).includes('on a DOM element'))
    .map((call) => call.join(' '));
  expect(warnings).toEqual([]);
  expect(svg?.closest('[aria-hidden="true"]')).toBeTruthy();

  await act(async () => root.unmount());
  consoleError.mockRestore();
});
