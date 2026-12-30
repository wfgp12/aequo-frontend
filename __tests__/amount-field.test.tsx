import { AmountField } from '@/components/common/amount-field';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { EMPTY_AMOUNT, eraseLast, expectCap, typeKeys } from './helpers/amount';

// El campo de valor, directo (criteria/20-amount-cents.md, issue #165): cómo se ve y qué pasa al escribir, borrar y
// pegar. Qué recibe el backend se comprueba en cada formulario.
const LABEL = 'Monto en pesos';

/** El campo con un dueño que guarda lo que él le entrega, como en la app. */
function Host(props: { placeholder?: string; label?: string; editable?: boolean }) {
  const [value, setValue] = useState('');
  return <AmountField value={value} onChange={setValue} {...props} />;
}

const field = () => screen.getByLabelText(LABEL);
const show = () => render(<Host />);

describe('El campo de valor con centavos', () => {
  it('CA-RF06-175 vacío se ve «$ 0,00» y sigue contando como vacío', async () => {
    await show();

    expect(field()).toHaveDisplayValue('');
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

    expect(field()).toHaveDisplayValue(shown);
  });

  it('CA-RF06-176 el valor cambia con cada tecla', async () => {
    await show();
    const seen: string[] = [];

    for (const key of '150075') {
      await typeKeys(field, key);
      seen.push(field().props.value);
    }

    expect(seen).toEqual(['$ 0,01', '$ 0,15', '$ 1,50', '$ 15,00', '$ 150,07', '$ 1.500,75']);
  });

  it.each(['1500.75', '1500,75', '1a5b0 0x7$5', '-150075'])(
    'CA-RF06-177 al teclear «%s» solo cuentan las cifras: «$ 1.500,75»',
    async (typed) => {
      await show();

      await typeKeys(field, typed);

      expect(field()).toHaveDisplayValue('$ 1.500,75');
    },
  );

  it.each(['0', '000'])('CA-RF06-178 teclear «%s» deja el campo vacío', async (typed) => {
    await show();

    await typeKeys(field, typed);

    expect(field()).toHaveDisplayValue('');
    expect(field().props.placeholder).toBe(EMPTY_AMOUNT);
    await typeKeys(field, '7');
    expect(field()).toHaveDisplayValue('$ 0,07');
  });

  it('CA-RF06-179 borrar va de derecha a izquierda hasta vaciar', async () => {
    await show();
    await typeKeys(field, '150075');
    const seen: string[] = [];

    for (let i = 0; i < 6; i++) {
      await eraseLast(field);
      seen.push(field().props.value);
    }

    expect(seen).toEqual(['$ 150,07', '$ 15,00', '$ 1,50', '$ 0,15', '$ 0,01', '']);
    expect(field().props.placeholder).toBe(EMPTY_AMOUNT);
  });

  it('CA-RF06-179 seleccionar todo y escribir «300» deja «$ 3,00»', async () => {
    await show();
    await typeKeys(field, '150075');

    await fireEvent.changeText(field(), '3');
    await typeKeys(field, '00');

    expect(field()).toHaveDisplayValue('$ 3,00');
  });

  it.each([
    ['1500.75', '$ 1.500,75'],
    ['$ 1.500,75', '$ 1.500,75'],
    ['45000', '$ 450,00'],
  ])('CA-RF06-180 pegar «%s» deja «%s»', async (pasted, shown) => {
    await show();

    await fireEvent.changeText(field(), pasted);

    expect(field()).toHaveDisplayValue(shown);
  });

  it('CA-RF06-181 llega hasta «$ 999.999.999.999,00» y la cifra que pasa del tope no entra', async () => {
    await show();

    await expectCap(field);
  });

  it('CA-RF06-194 se anuncia con su nombre y lo que se ve, con teclado numérico sin punto ni coma', async () => {
    await show();
    await typeKeys(field, '150075');

    expect(screen.getByLabelText(LABEL)).toHaveDisplayValue('$ 1.500,75');
    expect(field().props.keyboardType).toBe('number-pad');
    expect(field().props.inputMode).toBe('numeric');
  });

  it('CA-RF06-184 un valor opcional (ayuda en blanco) vacío no muestra «$ 0,00»', async () => {
    await render(<Host placeholder="" label="Cupo (opcional)" />);
    const limit = screen.getByLabelText('Cupo (opcional)');

    expect(limit).toHaveDisplayValue('');
    expect(limit.props.placeholder).toBe('');
  });

  it('deshabilitado no se puede editar', async () => {
    await render(<Host editable={false} />);

    expect(field().props.editable).toBe(false);
  });
});
