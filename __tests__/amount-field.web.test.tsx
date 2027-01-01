// Tiene que ir primero: pone el DOM antes de que se cargue react-dom
import './helpers/dom';
import { AmountField } from '@/components/common/amount-field';
import { AmountStep } from '@/components/register/amount-step';
import { Lock } from '@/components/ui/lock';
import { act, useState } from 'react';

// El campo de valor en el navegador (criteria/24-amount-field-flicker.md, issue #180): pegar, el cursor, el teclado
// físico y el foco. Las teclas se simulan como las hace el navegador: primero avisa y, si nadie lo impide, cambia el
// texto donde está el cursor.
jest.mock('react-native', () => ({
  ...require('react-native-web'),
  TurboModuleRegistry: { get: () => null },
}));
// Sin NativeWind, y las clases quedan en `data-class` para saber si cambia cómo se ve
jest.mock('react-native-css-interop/jsx-runtime', () => {
  const real = require('react/jsx-runtime');
  const withClasses =
    (draw: (...args: unknown[]) => unknown) =>
    (type: unknown, props: { className?: string }, ...rest: unknown[]) =>
      draw(
        type,
        props?.className ? { ...props, dataSet: { class: props.className } } : props,
        ...rest,
      );
  return {
    ...real,
    jsx: withClasses(real.jsx),
    jsxs: withClasses(real.jsxs),
    createInteropElement: require('react').createElement,
  };
});
jest.mock('react-native-css-interop/jsx-dev-runtime', () => {
  const real = require('react/jsx-dev-runtime');
  return {
    ...real,
    createInteropElement: require('react').createElement,
    jsxDEV: (type: unknown, props: { className?: string }, ...rest: unknown[]) =>
      real.jsxDEV(
        type,
        props?.className ? { ...props, dataSet: { class: props.className } } : props,
        ...rest,
      ),
  };
});
jest.mock('nativewind', () => ({
  useColorScheme: () => ({ colorScheme: 'light' }),
  cssInterop: () => undefined,
}));

type Root = { render: (node: React.ReactNode) => void; unmount: () => void };
// Con `require`: el proyecto no trae los tipos de react-dom
const { createRoot } = require('react-dom/client') as { createRoot: (node: Element) => Root };
let root: Root | undefined;

beforeAll(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});
afterEach(async () => {
  await act(async () => root?.unmount());
  root = undefined;
  document.body.innerHTML = '';
});

async function draw(element: React.ReactElement) {
  root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () => root!.render(element));
}

function Host({ initial, editable }: { initial: string; editable?: boolean }) {
  const [value, setValue] = useState(initial);
  return <AmountField value={value} onChange={setValue} editable={editable} />;
}

function Step() {
  const [value, setValue] = useState('1500.75');
  return <AmountStep type="EXPENSE" value={value} onChange={setValue} onNext={() => {}} />;
}

const input = () => document.querySelector<HTMLInputElement>('input')!;
const all = () => [...document.querySelectorAll<HTMLElement>('body *')];
/** Los textos dibujados con ese monto. */
const drawn = (shown: string) =>
  all().filter((e) => e.children.length === 0 && e.textContent === shown);

/** El campo guarda esas cifras y se ve ese monto. */
function expectField(stored: string, shown: string) {
  expect(input().value).toBe(stored);
  if (shown) expect(drawn(shown)).toHaveLength(1);
  else expect(document.body.textContent).not.toMatch(/\$\s?\d/);
}

/** Abre el campo con ese valor y lo enfoca. */
async function focused(initial = '') {
  await draw(<Host initial={initial} />);
  await act(async () => input().focus());
}

// --- El navegador ---

const setValue = (value: string) =>
  Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')!.set!.call(
    input(),
    value,
  );

function edit(text: string, from: number, to: number, inputType: string) {
  const field = input();
  // De solo lectura o deshabilitado, el navegador no cambia el texto
  if (field.readOnly || field.disabled) return;
  const init = { bubbles: true, inputType, data: text || null };
  const before = new window.InputEvent('beforeinput', { ...init, cancelable: true });
  if (!field.dispatchEvent(before)) return;
  setValue(field.value.slice(0, from) + text + field.value.slice(to));
  field.setSelectionRange(from + text.length, from + text.length);
  field.dispatchEvent(new window.InputEvent('input', init));
}

type Keys = { ctrlKey?: boolean; metaKey?: boolean };

/** Pegar lo copiado: el navegador avisa con `paste` y, si nadie lo impide, lo escribe donde está el cursor. */
function pasteAt(field: HTMLInputElement, from: number, to: number, clipboard: string) {
  const event = new window.Event('paste', { bubbles: true, cancelable: true });
  Object.defineProperty(event, 'clipboardData', { value: { getData: () => clipboard } });
  if (field.dispatchEvent(event)) edit(clipboard, from, to, 'insertFromPaste');
}

type Action = (field: HTMLInputElement, from: number, to: number, clipboard: string) => void;
const move = (field: HTMLInputElement, at: number) => field.setSelectionRange(at, at);

/** Lo que hace el navegador con Ctrl o Cmd y una letra. */
const SHORTCUTS: Record<string, Action> = {
  a: (field) => field.select(),
  v: pasteAt,
};
/** Lo que hace con las teclas de borrar y de moverse. */
const KEYS: Record<string, Action> = {
  Backspace: (_f, from, to) => {
    if (to > 0) edit('', from === to ? from - 1 : from, to, 'deleteContentBackward');
  },
  Delete: (field, from, to) => {
    if (from < field.value.length)
      edit('', from, from === to ? to + 1 : to, 'deleteContentForward');
  },
  ArrowLeft: (field, from) => move(field, Math.max(0, from - 1)),
  ArrowRight: (field, _from, to) => move(field, Math.min(field.value.length, to + 1)),
  Home: (field) => move(field, 0),
  End: (field) => move(field, field.value.length),
};

type Mods = { ctrlKey?: boolean; metaKey?: boolean };

/** Lo que hace el navegador con una tecla que nadie impidió. */
function byDefault(key: string, mods: Mods, clipboard: string) {
  const field = input();
  const from = field.selectionStart ?? field.value.length;
  const to = field.selectionEnd ?? from;
  const command = mods.ctrlKey || mods.metaKey;
  const action = command ? SHORTCUTS[key] : KEYS[key];
  if (action) action(field, from, to, clipboard);
  else if (!command && key.length === 1) edit(key, from, to, 'insertText');
}

/** Una tecla; `clipboard` es lo que hay copiado (para Ctrl+V). */
async function press(key: string, mods: Mods = {}, clipboard = '') {
  await act(async () => {
    const init = { key, ...mods, bubbles: true, cancelable: true };
    if (input().dispatchEvent(new window.KeyboardEvent('keydown', init)))
      byDefault(key, mods, clipboard);
    input().dispatchEvent(new window.KeyboardEvent('keyup', init));
  });
}

const type = async (text: string) => {
  for (const key of text) await press(key);
};
const paste = (text: string, mods: Mods = { ctrlKey: true }) => press('v', mods, text);

/** Un clic que deja el cursor en esa posición. */
async function clickAt(position: number) {
  await act(async () => {
    const init = { bubbles: true, cancelable: true, button: 0 };
    input().dispatchEvent(new window.MouseEvent('mousedown', init));
    input().focus();
    input().setSelectionRange(position, position);
    input().dispatchEvent(new window.MouseEvent('mouseup', init));
    input().dispatchEvent(new window.MouseEvent('click', init));
  });
}

/** Llegar al campo con Tab: el navegador le pone el foco y selecciona todo su texto. */
async function tabIn() {
  await act(async () => {
    input().blur();
    const init = { key: 'Tab', bubbles: true, cancelable: true };
    if (!document.body.dispatchEvent(new window.KeyboardEvent('keydown', init))) return;
    input().focus();
    input().select();
    input().dispatchEvent(new window.KeyboardEvent('keyup', init));
  });
}

/** Doble clic: en el segundo `mousedown` el navegador selecciona todo el texto, si nadie lo impide. */
async function doubleClick() {
  await clickAt(input().value.length);
  await act(async () => {
    const init = { bubbles: true, cancelable: true, button: 0, detail: 2 };
    const mouse = (name: string) => input().dispatchEvent(new window.MouseEvent(name, init));
    if (mouse('mousedown')) input().select();
    mouse('mouseup');
    mouse('click');
    mouse('dblclick');
  });
}

describe('Pegar en la web', () => {
  it.each([
    ['Ctrl+V', { ctrlKey: true }],
    ['Cmd+V', { metaKey: true }],
  ])('CA-RF06-214 pegar «$ 1.500,75» con %s en el campo vacío', async (_name, mods) => {
    await focused();

    await paste('$ 1.500,75', mods);

    expectField('150075', '$ 1.500,75');
  });

  it('CA-RF06-214 pegar sobre un valor lo reemplaza, y después se sigue tecleando', async () => {
    await focused('45000');

    await paste('1500.75');

    expectField('150075', '$ 1.500,75');
    await type('9');
    expectField('1500759', '$ 15.007,59');
  });

  it.each([
    ['sin cifras', 'abc', '45000', '4500000', '$ 45.000,00'],
    ['más que el tope', '99999999999999999', '45000', '4500000', '$ 45.000,00'],
    ['sin cifras en el campo vacío', 'abc', '', '', ''],
    ['más que el tope en el campo vacío', '99999999999999999', '', '', ''],
  ])('CA-RF06-214 pegar algo %s no cambia nada', async (_c, pasted, initial, stored, shown) => {
    await focused(initial);

    await paste(pasted);

    expectField(stored, shown);
  });

  it.each([
    ['deshabilitado', <Host key="off" initial="45000" editable={false} />],
    [
      'mientras se guarda',
      <Lock key="lock" locked>
        <Host initial="45000" />
      </Lock>,
    ],
  ])('CA-RF06-214 con el campo %s, Ctrl+V no cambia lo que se ve ni el valor', async (_c, view) => {
    await draw(view);
    await act(async () => input().focus());

    await paste('1500.75');

    expectField('4500000', '$ 45.000,00');
  });
});

describe('El teclado físico y el cursor en la web', () => {
  it('CA-RF06-205 teclear seguido, tecla a tecla, no se confunde con pegar ni pierde cifras', async () => {
    await focused();

    await type('1500.75');

    expectField('150075', '$ 1.500,75');
  });

  it('CA-RF06-207 letras, signos y ceros a la izquierda no se quedan en el campo', async () => {
    await focused();

    await type('0a.,-');
    expectField('', '');

    await type('7b');
    expectField('7', '$ 0,07');
  });

  const MOVES: [string, () => Promise<unknown>][] = [
    ['las flechas', async () => [await press('ArrowLeft'), await press('ArrowLeft')]],
    ['Inicio', () => press('Home')],
    ['Inicio y Fin', async () => [await press('Home'), await press('End')]],
    ['un clic en medio de la cifra', () => clickAt(2)],
    ['Supr', async () => [await press('Home'), await press('Delete')]],
    ['llegar con Tab', tabIn],
    ['un doble clic', doubleClick],
    [
      'usar Ctrl+A, salir y volver con Tab',
      async () => [await press('a', { ctrlKey: true }), await tabIn()],
    ],
  ];

  it.each(MOVES)(
    'CA-RF06-218 tras %s el valor no cambia, la cifra entra por la derecha y borrar quita la última',
    async (_name, move) => {
      await focused('1500.75');

      await move();

      expectField('150075', '$ 1.500,75');
      await type('9');
      expectField('1500759', '$ 15.007,59');
      await move();
      await press('Backspace');
      expectField('150075', '$ 1.500,75');
    },
  );

  it.each([
    ['Ctrl+A', { ctrlKey: true }],
    ['Cmd+A', { metaKey: true }],
  ])('CA-RF06-218 con %s y tecleando se reemplaza el valor', async (_name, mods) => {
    await focused('1500.75');

    await press('a', mods);
    await type('300');

    expectField('300', '$ 3,00');
  });

  it('CA-RF06-218 si llegué con Tab, Ctrl+A y tecleando sigue reemplazando el valor', async () => {
    await focused('1500.75');
    await tabIn();

    await press('a', { ctrlKey: true });
    await type('300');

    expectField('300', '$ 3,00');
  });

  it('CA-RF06-209 un valor que llega con fracciones de centavo guarda las mismas cifras que se ven', async () => {
    await focused('0.015');

    const shown = all().find((e) => !e.children.length && /^\$ \d/.test(e.textContent ?? ''));

    expect(shown).toBeDefined();
    expect(input().value).toBe(String(Number(shown!.textContent!.replace(/\D/g, ''))));
  });
});

describe('Foco y lector de pantalla en la web', () => {
  const appearance = () =>
    all().map((e) => [
      e.tagName,
      e.getAttribute('class'),
      e.getAttribute('style'),
      e.getAttribute('data-class'),
    ]);

  it('CA-RF06-211 en el paso 1 el campo enfocado se marca y al salir se quita', async () => {
    await draw(<Step />);
    await act(async () => input().blur());
    const rest = appearance();

    await act(async () => input().focus());
    // Con una clase de foco (CSS) el árbol no cambia: también vale, si está en el campo, en el monto dibujado o en lo
    // que los contiene (los botones tienen su propio anillo de foco)
    const around = (element?: Element | null): Element[] =>
      element ? [element, ...around(element.parentElement)] : [];
    const marked =
      JSON.stringify(appearance()) !== JSON.stringify(rest) ||
      [...around(input()), ...around(drawn('$ 1.500,75')[0])].some((e) =>
        /(^|\s|:)focus(-visible|-within)?:(border|ring|outline-(?!none)|underline)/.test(
          e.getAttribute('data-class') ?? '',
        ),
      );
    expect(marked).toBe(true);

    await act(async () => input().blur());
    expect(appearance()).toEqual(rest);
  });

  it('CA-RF06-211 con Tab hay una sola parada por campo', async () => {
    await draw(<Host initial="1500.75" />);

    const stops = all().filter((e) =>
      e.matches('input, textarea, select, button, a[href], [tabindex]:not([tabindex="-1"])'),
    );

    expect(stops).toEqual([input()]);
  });

  it('CA-RF06-213 el monto dibujado queda oculto para el lector de pantalla', async () => {
    await draw(<Host initial="1500.75" />);

    expectField('150075', '$ 1.500,75');
    expect(drawn('$ 1.500,75')[0].closest('[aria-hidden="true"]')).not.toBeNull();
    expect(input().closest('[aria-hidden="true"]')).toBeNull();
  });
});
