import { FixedChargeSheet } from '@/components/cards/fixed-charge-sheet';
import { AmountField } from '@/components/common/amount-field';
import { AmountStep } from '@/components/register/amount-step';
import { Lock } from '@/components/ui/lock';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import {
  EMPTY_AMOUNT,
  eraseLast,
  expectAmount,
  expectCap,
  shownAmount,
  typeKeys,
} from './helpers/amount';

// El campo de valor, directo (criteria/20-amount-cents.md, issue #165, y criteria/24-amount-field-flicker.md, issue
// #180): qué guarda por dentro, qué dibuja, qué anuncia y qué pasa al escribir y borrar. Lo que solo pasa en la web
// (pegar, cursor, Tab) está en amount-field.web.test.tsx. Qué recibe el backend se comprueba en cada formulario.

// Sin NativeWind, las clases llegan a los elementos y se puede saber si algo se ve
jest.mock('react-native-css-interop/jsx-runtime', () => ({
  ...require('react/jsx-runtime'),
  createInteropElement: require('react').createElement,
}));
jest.mock('react-native-css-interop/jsx-dev-runtime', () => ({
  ...require('react/jsx-dev-runtime'),
  createInteropElement: require('react').createElement,
}));

const LABEL = 'Monto en pesos';

type HostProps = {
  initial?: string;
  placeholder?: string;
  label?: string;
  editable?: boolean;
};

/** El campo con un dueño que guarda lo que él le entrega, como en la app. */
function Host({ initial = '', ...props }: HostProps) {
  const [value, setValue] = useState(initial);
  return (
    <>
      <AmountField value={value} onChange={setValue} {...props} />
      {/* La app cambia el valor con el campo abierto: «Empezar de nuevo», un sugerido que llega tarde */}
      <Pressable accessibilityRole="button" onPress={() => setValue('99.5')}>
        <Text>Cambiar desde fuera</Text>
      </Pressable>
    </>
  );
}

function Step() {
  const [value, setValue] = useState('1500.75');
  return <AmountStep type="EXPENSE" value={value} onChange={setValue} onNext={jest.fn()} />;
}

const field = () => screen.getByLabelText(LABEL);
const show = (props: HostProps = {}) => render(<Host {...props} />);

type Element = ReturnType<typeof field>;

const styleOf = (node: Element) =>
  (StyleSheet.flatten(node.props.style) ?? {}) as Record<string, unknown>;
const classesOf = (node: Element) =>
  String(node.props.className ?? '')
    .split(/\s+/)
    .filter(Boolean);
/** Las clases que cuentan en el teléfono: las `web:` no. */
const phoneClasses = (node: Element) => classesOf(node).filter((c) => !c.startsWith('web:'));

const chain = (node: Element) => {
  const out: Element[] = [];
  for (let n: Element | null = node; n; n = n.parent as Element | null) out.push(n);
  return out;
};
/** Él o algo que lo contiene está en opacidad 0. */
const faded = (node: Element) =>
  chain(node).some((n) => styleOf(n).opacity === 0 || classesOf(n).includes('opacity-0'));
/** Lo que se teclea en el campo no se ve. */
const digitsHidden = (node: Element) =>
  faded(node) ||
  styleOf(node).color === 'transparent' ||
  classesOf(node).includes('text-transparent');
/** Cómo se ve un elemento: sus estilos y clases, y los de lo que lo contiene. */
const look = (node: Element) => chain(node).map((n) => [styleOf(n), phoneClasses(n)]);

const everything = () => screen.container.queryAll(() => true) as Element[];
/** Cómo se ve toda la pantalla. */
const appearance = () => everything().map((n) => [n.type, styleOf(n), phoneClasses(n)]);
const focusClasses = () =>
  everything()
    .flatMap(phoneClasses)
    .filter((c) => /(^|:)focus(-visible|-within)?:/.test(c));

/** Los textos dibujados con ese monto, aunque estén ocultos para el lector de pantalla. */
const drawn = (shown: string) => screen.queryAllByText(shown, { includeHiddenElements: true });
/** El monto se ve una vez, como texto, y el lector de pantalla no lo lee aparte. */
function expectDrawn(shown: string) {
  expect(drawn(shown)).toHaveLength(1);
  expect(faded(drawn(shown)[0])).toBe(false);
  expect(screen.queryByText(shown)).toBeNull();
}
const expectNothingDrawn = () =>
  expect(screen.queryByText(/\$\s?\d/, { includeHiddenElements: true })).toBeNull();

describe('El campo de valor con centavos', () => {
  it('CA-RF06-175 vacío se ve «$ 0,00» y sigue contando como vacío', async () => {
    await show();

    expectAmount(field(), '');
    expect(field().props.placeholder).toBe(EMPTY_AMOUNT);
  });

  it.each([
    ['5', '$ 0,05'],
    ['50', '$ 0,50'],
    ['150075', '$ 1.500,75'],
    ['4500000', '$ 45.000,00'],
  ])('CA-RF06-176 al teclear «%s» se ve «%s»', async (typed, shown) => {
    await show();

    await typeKeys(field, typed);

    expectAmount(field(), shown);
  });

  it('CA-RF06-176 el valor cambia con cada tecla', async () => {
    await show();
    const seen: string[] = [];

    for (const key of '150075') {
      await typeKeys(field, key);
      seen.push(shownAmount(field()));
    }

    expect(seen).toEqual(['$ 0,01', '$ 0,15', '$ 1,50', '$ 15,00', '$ 150,07', '$ 1.500,75']);
  });

  it.each(['1500.75', '1500,75', '1a5b0 0x7$5', '-150075'])(
    'CA-RF06-177 al teclear «%s» solo cuentan las cifras: «$ 1.500,75»',
    async (typed) => {
      await show();

      await typeKeys(field, typed);

      expectAmount(field(), '$ 1.500,75');
    },
  );

  it.each(['0', '000'])('CA-RF06-178 teclear «%s» deja el campo vacío', async (typed) => {
    await show();

    await typeKeys(field, typed);

    expectAmount(field(), '');
    expect(field().props.placeholder).toBe(EMPTY_AMOUNT);
    await typeKeys(field, '7');
    expectAmount(field(), '$ 0,07');
  });

  it('CA-RF06-179 borrar va de derecha a izquierda hasta vaciar', async () => {
    await show();
    await typeKeys(field, '150075');
    const seen: string[] = [];

    for (let i = 0; i < 6; i++) {
      await eraseLast(field);
      seen.push(shownAmount(field()));
    }

    expect(seen).toEqual(['$ 150,07', '$ 15,00', '$ 1,50', '$ 0,15', '$ 0,01', '']);
    expect(field().props.placeholder).toBe(EMPTY_AMOUNT);
  });

  it('CA-RF06-179 seleccionar todo y escribir «300» deja «$ 3,00»', async () => {
    await show();
    await typeKeys(field, '150075');

    await fireEvent.changeText(field(), '3');
    await typeKeys(field, '00');

    expectAmount(field(), '$ 3,00');
  });

  it.each([
    ['1500.75', '$ 1.500,75'],
    ['$ 1.500,75', '$ 1.500,75'],
    ['45000', '$ 450,00'],
  ])('CA-RF06-180 pegar «%s» deja «%s»', async (pasted, shown) => {
    await show();

    await fireEvent.changeText(field(), pasted);

    expectAmount(field(), shown);
  });

  it('CA-RF06-181 llega hasta «$ 999.999.999.999,00» y la cifra que pasa del tope no entra', async () => {
    await show();

    await expectCap(field);
  });

  it('CA-RF06-194 se anuncia con su nombre y lo que se ve, con teclado numérico sin punto ni coma', async () => {
    await show();
    await typeKeys(field, '150075');

    expectAmount(screen.getByLabelText(LABEL), '$ 1.500,75');
    expect(field().props.keyboardType).toBe('number-pad');
    expect(field().props.inputMode).toBe('numeric');
  });

  it('CA-RF06-184 un valor opcional (ayuda en blanco) vacío no muestra «$ 0,00»', async () => {
    await show({ placeholder: '', label: 'Cupo (opcional)' });
    const limit = screen.getByLabelText('Cupo (opcional)');

    expectAmount(limit, '');
    expect(limit.props.placeholder).toBe('');
    expectNothingDrawn();
  });

  it('deshabilitado no se puede editar', async () => {
    await show({ editable: false });

    expect(field().props.editable).toBe(false);
  });
});

describe('El valor no parpadea: el campo guarda las cifras y la app dibuja el monto', () => {
  it.each([
    ['5', '5', '$ 0,05'],
    ['50', '50', '$ 0,50'],
    ['150075', '150075', '$ 1.500,75'],
  ])(
    'CA-RF06-203 al teclear «%s» el campo guarda «%s», se ve «%s» y ni las cifras sueltas ni el cursor se ven',
    async (typed, stored, shown) => {
      await show();

      await typeKeys(field, typed);

      expect(field().props.value).toBe(stored);
      expectAmount(field(), shown);
      expectDrawn(shown);
      expect(digitsHidden(field())).toBe(true);
      expect(field().props.caretHidden).toBe(true);
    },
  );

  it('CA-RF06-205 las cifras que llegan juntas, porque se tecleó rápido, entran todas y no reemplazan lo escrito', async () => {
    await show();
    await typeKeys(field, '4500000');

    await fireEvent.changeText(field(), `${field().props.value}12`);

    expectAmount(field(), '$ 4.500.000,12');
  });

  it('CA-RF06-206 borrar quita la última cifra hasta vaciar, y vacío no dibuja nada', async () => {
    await show();
    await typeKeys(field, '150075');

    await eraseLast(field);

    expect(field().props.value).toBe('15007');
    expectAmount(field(), '$ 150,07');
    expectDrawn('$ 150,07');

    for (let i = 0; i < 5; i++) await eraseLast(field);
    expectAmount(field(), '');
    expectNothingDrawn();
  });

  it.each(['a', '.', ',', '-', ' '])(
    'CA-RF06-207 «%s» no cambia lo que se ve ni se queda en el campo: borrar después quita la última cifra que se ve',
    async (junk) => {
      await show();
      await typeKeys(field, '150075');

      await typeKeys(field, junk);

      expectAmount(field(), '$ 1.500,75');
      await eraseLast(field);
      expectAmount(field(), '$ 150,07');
    },
  );

  it('CA-RF06-207 un cero a la izquierda no se queda en el campo', async () => {
    await show();

    await typeKeys(field, '007');

    expect(field().props.value).toBe('7');
    expectAmount(field(), '$ 0,07');
  });

  it('CA-RF06-207 la cifra que pasa del tope no se queda en el campo', async () => {
    await show();
    await fireEvent.changeText(field(), '99999999999900');

    await typeKeys(field, '1');

    expect(field().props.value).toBe('99999999999900');
    await eraseLast(field);
    expectAmount(field(), '$ 99.999.999.999,90');
  });

  it('CA-RF06-208 vacío muestra la ayuda en el propio campo, en gris, y no dibuja ningún monto', async () => {
    await show();

    expectAmount(field(), '');
    expect(field().props.placeholder).toBe(EMPTY_AMOUNT);
    expect(field().props.placeholderTextColor).toBe('#757B81');
    expect(faded(field())).toBe(false);
    expectNothingDrawn();
  });

  it('CA-RF06-208 un cero guardado es un valor: se ve «$ 0,00», el campo guarda «0» y borrar una vez lo vacía', async () => {
    await show({ initial: '0' });
    expectAmount(field(), '$ 0,00');
    expectDrawn('$ 0,00');

    await typeKeys(field, '00');
    expect(field().props.value).toBe('0');

    await eraseLast(field);
    expectAmount(field(), '');
    expectNothingDrawn();
  });

  it('CA-RF06-208 sobre un cero guardado, «5» muestra «$ 0,05», guarda «5» y borrar una vez lo vacía', async () => {
    await show({ initial: '0' });

    await typeKeys(field, '5');

    expect(field().props.value).toBe('5');
    expectAmount(field(), '$ 0,05');
    await eraseLast(field);
    expectAmount(field(), '');
  });

  it.each([
    ['0.29', '$ 0,29', '$ 2,91', '$ 0,02'],
    ['0.57', '$ 0,57', '$ 5,71', '$ 0,05'],
    ['1005.7', '$ 1.005,70', '$ 10.057,01', '$ 100,57'],
  ])(
    'CA-RF06-209 si llega «%s» se ve «%s»; con «1» queda «%s» y borrando, «%s»',
    async (arrives, shown, typed, erased) => {
      const view = await show({ initial: arrives });
      expectAmount(field(), shown);
      expectDrawn(shown);

      await typeKeys(field, '1');
      expectAmount(field(), typed);

      await view.unmount();
      await show({ initial: arrives });
      await eraseLast(field);
      expectAmount(field(), erased);
    },
  );

  it('CA-RF06-209 si la app cambia el valor con el campo abierto, se ve el nuevo y se sigue a partir de él', async () => {
    await show();
    await typeKeys(field, '150075');

    await fireEvent.press(screen.getByRole('button', { name: 'Cambiar desde fuera' }));

    expectAmount(field(), '$ 99,50');
    expectDrawn('$ 99,50');
    expect(drawn('$ 1.500,75')).toHaveLength(0);
    await typeKeys(field, '1');
    expectAmount(field(), '$ 995,01');
  });

  it('CA-RF06-210 en el paso 1 el campo sigue enfocándose solo', async () => {
    await render(<Step />);

    expect(field().props.autoFocus).toBe(true);
  });

  it('CA-RF06-211 en el teléfono, el número del paso 1 no gana línea ni marca al enfocarlo', async () => {
    await render(<Step />);
    await fireEvent(field(), 'blur');
    const rest = appearance();

    await fireEvent(field(), 'focus');

    expect(appearance()).toEqual(rest);
    expect(focusClasses()).toEqual([]);
  });

  it('CA-RF06-211 un campo con caja se resalta al enfocarlo, también en el teléfono, y al salir se quita', async () => {
    await render(
      <FixedChargeSheet cardId="card-1" charge={null} onClose={jest.fn()} onChanged={jest.fn()} />,
    );
    await fireEvent(field(), 'blur');
    const rest = appearance();

    await fireEvent(field(), 'focus');
    const marked =
      JSON.stringify(appearance()) !== JSON.stringify(rest) || focusClasses().length > 0;
    expect(marked).toBe(true);

    await fireEvent(field(), 'blur');
    expect(appearance()).toEqual(rest);
  });

  it.each([
    ['deshabilitado', (node: React.ReactElement) => node, false],
    ['mientras se guarda', (node: React.ReactElement) => <Lock locked>{node}</Lock>, true],
  ])(
    'CA-RF06-212 %s: no se edita, se ve atenuado con su valor y sin las cifras sueltas',
    async (_case, wrap, editable) => {
      const view = await show({ initial: '1500.75' });
      expectDrawn('$ 1.500,75');
      const normal = look(drawn('$ 1.500,75')[0]);
      await view.unmount();

      await render(wrap(<Host initial="1500.75" editable={editable} />));

      expect(field().props.editable).toBe(false);
      expectAmount(field(), '$ 1.500,75');
      expectDrawn('$ 1.500,75');
      expect(look(drawn('$ 1.500,75')[0])).not.toEqual(normal);
      expect(digitsHidden(field())).toBe(true);
    },
  );

  it('CA-RF06-213 el lector de pantalla llega una sola vez: el campo con su nombre y el monto, no las cifras', async () => {
    await show({ initial: '1500.75' });

    expect(screen.getAllByLabelText(LABEL)).toHaveLength(1);
    expect(field()).toHaveAccessibilityValue({ text: '$ 1.500,75' });
    expectDrawn('$ 1.500,75');
  });

  it('CA-RF06-213 vacío no anuncia ningún monto escrito', async () => {
    await show();

    expect(shownAmount(field())).toBe('');
    expect(field().props.value).toBe('');
  });

  it('CA-RF06-217 después de cerrar el teclado y volver al campo, la cifra sigue entrando por la derecha', async () => {
    await show();
    await fireEvent(field(), 'focus');
    await typeKeys(field, '150');
    await fireEvent(field(), 'blur');

    await fireEvent(field(), 'focus');
    await typeKeys(field, '7');

    expectAmount(field(), '$ 15,07');
    expectDrawn('$ 15,07');
  });
});
