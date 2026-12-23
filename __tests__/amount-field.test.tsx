import { AmountField } from '@/components/common/amount-field';
import { fireEvent, render, screen } from '@testing-library/react-native';

// El campo de monto en pesos, directo (criteria/05-card-debt.md, CA-RF48-F09 y D10): cómo se ve, qué guarda al
// escribir y cuándo muestra su ayuda «$ 0».
const LABEL = 'Monto en pesos';

async function show(value: string, props: { placeholder?: string; label?: string } = {}) {
  const onChange = jest.fn();
  await render(<AmountField value={value} onChange={onChange} {...props} />);
  return { onChange, input: () => screen.getByLabelText(props.label ?? LABEL) };
}

describe('AmountField', () => {
  it('vacío muestra la ayuda «$ 0» y el texto en blanco', async () => {
    const { input } = await show('');

    expect(input()).toHaveDisplayValue('');
    expect(screen.getByPlaceholderText('$ 0')).toBe(input());
  });

  it('un monto opcional (ayuda en blanco) vacío no muestra «$ 0»', async () => {
    const { input } = await show('', { placeholder: '', label: 'Cupo (opcional)' });

    expect(input()).toHaveDisplayValue('');
    expect(screen.queryByPlaceholderText('$ 0')).toBeNull();
    expect(input().props.placeholder).toBe('');
  });

  it.each([
    ['45000', '$ 45.000'],
    ['1254700', '$ 1.254.700'],
    ['999999999999', '$ 999.999.999.999'],
    ['0', '$ 0'],
  ])('el valor «%s» se ve «%s»', async (value, shown) => {
    const { input } = await show(value);

    expect(input()).toHaveDisplayValue(shown);
  });

  it.each([
    ['$ 45.0001', '450001'],
    ['abc', ''],
    ['', ''],
    ['$ 007', '7'],
    ['1234567890123', '123456789012'],
  ])('al escribir «%s» sobre un campo vacío guarda «%s»', async (typed, saved) => {
    const { onChange, input } = await show('');

    await fireEvent.changeText(input(), typed);

    expect(onChange).toHaveBeenCalledWith(saved);
  });

  it('escribir ceros sobre un campo vacío no deja un cero (queda vacío)', async () => {
    const { onChange, input } = await show('');

    await fireEvent.changeText(input(), '0');
    await fireEvent.changeText(input(), '000');

    expect(onChange.mock.calls).toEqual([[''], ['']]);
  });

  it.each([['$ 0'], ['$ 00'], ['0'], ['$ 000']])(
    'con un cero guardado, escribir «%s» sigue guardando «0» (no lo borra ni lo vuelve null)',
    async (typed) => {
      const { onChange, input } = await show('0');
      expect(input()).toHaveDisplayValue('$ 0');

      await fireEvent.changeText(input(), typed);

      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onChange).toHaveBeenCalledWith('0');
    },
  );

  it('con un cero guardado, escribir otro dígito reemplaza el cero y vaciar el campo guarda vacío', async () => {
    const { onChange, input } = await show('0');

    await fireEvent.changeText(input(), '$ 05');
    await fireEvent.changeText(input(), '');

    expect(onChange.mock.calls).toEqual([['5'], ['']]);
  });

  it('con un monto distinto de cero, escribir ceros al final los agrega', async () => {
    const { onChange, input } = await show('5');

    await fireEvent.changeText(input(), '$ 50');

    expect(onChange).toHaveBeenCalledWith('50');
  });

  it('deshabilitado no se puede editar', async () => {
    await render(<AmountField value="5" onChange={jest.fn()} editable={false} />);

    expect(screen.getByLabelText(LABEL).props.editable).toBe(false);
  });
});
