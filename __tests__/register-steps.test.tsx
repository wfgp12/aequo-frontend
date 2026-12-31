import { useState } from 'react';
import { FlowHeader } from '@/components/register/flow-header';
import { CategoryStep } from '@/components/register/category-step';
import { DescriptionStep } from '@/components/register/description-step';
import { DateStep } from '@/components/register/date-step';
import { PaymentMethodStep } from '@/components/register/payment-method-step';
import { AmountStep } from '@/components/register/amount-step';
import { NetworkError } from '@/lib/api/client';
import { listCategories } from '@/lib/api/categories';
import { MAX_DESCRIPTION } from '@/lib/api/transactions';
import { yesterday, today } from '@/lib/utils/dates';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { expectCap } from './helpers/amount';

jest.mock('@/lib/api/categories', () => ({ listCategories: jest.fn() }));

const categories = [
  {
    id: 'c1',
    name: 'Alimentación',
    type: 'EXPENSE',
    isDefault: true,
    systemKey: 'FOOD',
    icon: 'TAG' as const,
    entries: 0,
    usageCount: 0,
  },
  {
    id: 'c2',
    name: 'Transporte',
    type: 'EXPENSE',
    isDefault: true,
    systemKey: 'FOOD',
    icon: 'TAG' as const,
    entries: 0,
    usageCount: 0,
  },
  {
    id: 'c3',
    name: 'Mascotas',
    type: 'EXPENSE',
    isDefault: false,
    systemKey: null,
    icon: 'TAG' as const,
    entries: 12,
    usageCount: 0,
  },
] as const;

describe('EncabezadoRegistro', () => {
  it('muestra el título, el avance "N de 5" y cierra con la ✕', async () => {
    const onClose = jest.fn();
    await render(<FlowHeader title="Nuevo egreso" step={2} onClose={onClose} />);

    expect(screen.getByText('Nuevo egreso')).toBeOnTheScreen();
    expect(screen.getByText('2 de 5')).toBeOnTheScreen();
    expect(screen.getByLabelText('Paso 2 de 5')).toBeOnTheScreen();

    await fireEvent.press(screen.getByLabelText('Cerrar'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('PasoValor', () => {
  const onChange = jest.fn();
  const onNext = jest.fn();

  beforeEach(() => {
    onChange.mockReset();
    onNext.mockReset();
  });

  const open = (value: string, type: 'INCOME' | 'EXPENSE' = 'EXPENSE') =>
    render(<AmountStep type={type} value={value} onChange={onChange} onNext={onNext} />);

  it('pregunta según el tipo', async () => {
    await open('');
    expect(screen.getByText('¿Cuánto gastaste?')).toBeOnTheScreen();
    expect(screen.getByText('Pesos colombianos (COP)')).toBeOnTheScreen();
  });

  it('para un ingreso pregunta cuánto recibiste', async () => {
    await open('', 'INCOME');
    expect(screen.getByText('¿Cuánto recibiste?')).toBeOnTheScreen();
  });

  it('muestra el monto con separador de miles', async () => {
    await open('45000');
    expect(screen.getByLabelText('Monto en pesos').props.value).toBe('$ 45.000,00');
  });

  it('solo deja pasar dígitos, sin ceros a la izquierda y con tope de 999.999.999.999', async () => {
    function Host() {
      const [value, setValue] = useState('');
      return <AmountStep type="EXPENSE" value={value} onChange={setValue} onNext={onNext} />;
    }
    await render(<Host />);
    const field = () => screen.getByLabelText('Monto en pesos');

    await fireEvent.changeText(field(), '12a.3b');
    expect(field()).toHaveDisplayValue('$ 1,23');

    await fireEvent.changeText(field(), '000450');
    expect(field()).toHaveDisplayValue('$ 4,50');

    await expectCap(field);
  });

  it('con monto cero o vacío no deja avanzar', async () => {
    await open('');
    await fireEvent.press(screen.getByText('Siguiente'));
    expect(onNext).not.toHaveBeenCalled();
  });

  it('con un monto válido avanza', async () => {
    await open('45000');
    await fireEvent.press(screen.getByText('Siguiente'));
    expect(onNext).toHaveBeenCalledTimes(1);
  });
});

describe('PasoCategoria', () => {
  const onSelect = jest.fn();
  const onBack = jest.fn();

  beforeEach(() => {
    onSelect.mockReset();
    onBack.mockReset();
    jest
      .mocked(listCategories)
      .mockReset()
      .mockResolvedValue([...categories]);
  });

  const open = (type: 'INCOME' | 'EXPENSE' = 'EXPENSE') =>
    render(<CategoryStep type={type} onSelect={onSelect} onBack={onBack} />);

  it('lista las categorías del backend para el tipo y marca las personales', async () => {
    await open();

    expect(await screen.findByText('Alimentación')).toBeOnTheScreen();
    expect(screen.getByText('Transporte')).toBeOnTheScreen();
    expect(screen.getByText('Mascotas')).toBeOnTheScreen();
    expect(screen.getAllByText('Personal')).toHaveLength(1);
    expect(listCategories).toHaveBeenCalledWith('EXPENSE');
  });

  it('pide las categorías de ingreso cuando es un ingreso', async () => {
    await open('INCOME');
    await screen.findByText('Alimentación');
    expect(listCategories).toHaveBeenCalledWith('INCOME');
  });

  it('mientras carga muestra un indicador', async () => {
    jest.mocked(listCategories).mockReturnValue(new Promise(() => undefined));
    await open();
    expect(screen.getByLabelText('Cargando categorías')).toBeOnTheScreen();
  });

  it('al tocar una categoría la devuelve para avanzar', async () => {
    await open();

    await fireEvent.press(await screen.findByLabelText('Transporte'));

    expect(onSelect).toHaveBeenCalledWith(categories[1]);
  });

  it('la búsqueda ignora mayúsculas y tildes', async () => {
    await open();
    await screen.findByText('Alimentación');

    await fireEvent.changeText(screen.getByLabelText('Buscar categoría'), 'alimentacion');

    expect(screen.getByText('Alimentación')).toBeOnTheScreen();
    expect(screen.queryByText('Transporte')).toBeNull();
  });

  it('avisa cuando la búsqueda no encuentra nada', async () => {
    await open();
    await screen.findByText('Alimentación');

    await fireEvent.changeText(screen.getByLabelText('Buscar categoría'), 'zzz');

    expect(screen.getByText('No encontramos categorías con ese nombre.')).toBeOnTheScreen();
  });

  it('si falla la carga avisa y permite reintentar', async () => {
    jest.mocked(listCategories).mockRejectedValueOnce(new NetworkError());
    await open();

    expect(await screen.findByText(/No hay conexión con el servidor/)).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Reintentar'));

    expect(await screen.findByText('Alimentación')).toBeOnTheScreen();
    expect(listCategories).toHaveBeenCalledTimes(2);
  });

  it('ante cualquier otro fallo muestra el mensaje general', async () => {
    jest.mocked(listCategories).mockRejectedValue(new Error('boom'));
    await open();
    expect(await screen.findByText(/No pudimos cargar tus categorías/)).toBeOnTheScreen();
  });

  it('Atrás vuelve al paso anterior', async () => {
    await open();
    await fireEvent.press(await screen.findByText('Atrás'));
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});

describe('PasoMetodoPago', () => {
  const onSelect = jest.fn();
  const onBack = jest.fn();

  beforeEach(() => {
    onSelect.mockReset();
    onBack.mockReset();
  });

  const open = (type: 'INCOME' | 'EXPENSE' = 'EXPENSE') =>
    render(<PaymentMethodStep type={type} onSelect={onSelect} onBack={onBack} />);

  it.each([
    ['Efectivo', 'CASH'],
    ['Tarjeta débito', 'DEBIT'],
    ['Transferencia', 'TRANSFER'],
  ])('al tocar "%s" avanza con %s', async (label, value) => {
    await open();
    await fireEvent.press(screen.getByLabelText(label));
    expect(onSelect).toHaveBeenCalledWith(value);
  });

  it('CA-RF26-F01 para un egreso ofrece la tarjeta de crédito y al tocarla avanza, sin aviso', async () => {
    await open();

    await fireEvent.press(screen.getByLabelText('Tarjeta crédito'));

    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith('CREDIT_CARD');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(/se podrán registrar muy pronto/)).toBeNull();
  });

  it('para un ingreso no ofrece la tarjeta de crédito', async () => {
    await open('INCOME');

    expect(screen.queryByLabelText('Tarjeta crédito')).toBeNull();
    expect(screen.getByText('¿Cómo lo recibiste?')).toBeOnTheScreen();
  });

  it('Atrás vuelve al paso anterior', async () => {
    await open();
    await fireEvent.press(screen.getByText('Atrás'));
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});

describe('PasoFecha', () => {
  const onChange = jest.fn();
  const onNext = jest.fn();
  const onBack = jest.fn();

  beforeEach(() => {
    onChange.mockReset();
    onNext.mockReset();
    onBack.mockReset();
  });

  const open = (date: string) =>
    render(<DateStep date={date} onChange={onChange} onNext={onNext} onBack={onBack} />);

  it('hoy viene seleccionado y no muestra el calendario', async () => {
    await open(today());

    expect(screen.getByText('Hoy')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Mes siguiente')).toBeNull();
  });

  it('"Ayer" cambia la fecha a la de ayer', async () => {
    await open(today());

    await fireEvent.press(screen.getByText('Ayer'));

    expect(onChange).toHaveBeenCalledWith(yesterday());
  });

  it('"Hoy" vuelve a la fecha de hoy', async () => {
    await open(yesterday());

    await fireEvent.press(screen.getByText('Hoy'));

    expect(onChange).toHaveBeenCalledWith(today());
  });

  it('"Otra fecha" abre el calendario y permite elegir un día', async () => {
    await open('2026-03-10');
    expect(screen.getByLabelText('Mes siguiente')).toBeOnTheScreen();

    await fireEvent.press(screen.getByLabelText('miércoles, 11 de marzo de 2026'));

    expect(onChange).toHaveBeenCalledWith('2026-03-11');
  });

  it('abre el calendario al tocar "Otra fecha"', async () => {
    await open(today());

    await fireEvent.press(screen.getByText('Otra fecha'));

    expect(screen.getByLabelText('Mes siguiente')).toBeOnTheScreen();
  });

  it('muestra la fecha elegida en texto largo', async () => {
    await open('2026-09-17');
    expect(screen.getByText('jueves, 17 de septiembre de 2026')).toBeOnTheScreen();
  });

  it('Siguiente y Atrás navegan', async () => {
    await open('2026-03-10');

    await fireEvent.press(screen.getByText('Siguiente'));
    await fireEvent.press(screen.getByText('Atrás'));

    expect(onNext).toHaveBeenCalledTimes(1);
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});

describe('PasoDescripcion', () => {
  const onChange = jest.fn();
  const onBack = jest.fn();
  const onSave = jest.fn();
  const summary = {
    amount: 45000,
    category: 'Alimentación',
    method: 'Tarjeta débito',
    date: today(),
  };

  beforeEach(() => {
    onChange.mockReset();
    onBack.mockReset();
    onSave.mockReset();
  });

  const open = (props: { saving?: boolean; error?: string | null; description?: string } = {}) =>
    render(
      <DescriptionStep
        description={props.description ?? ''}
        onChange={onChange}
        summary={summary}
        saving={props.saving ?? false}
        error={props.error ?? null}
        onBack={onBack}
        onSave={onSave}
      />,
    );

  it('muestra el resumen para revisar todo antes de guardar', async () => {
    await open();

    expect(screen.getByText('¿Quieres agregar una nota?')).toBeOnTheScreen();
    expect(screen.getByText('Resumen')).toBeOnTheScreen();
    expect(screen.getByText('$ 45.000')).toBeOnTheScreen();
    expect(screen.getByText('Alimentación')).toBeOnTheScreen();
    expect(screen.getByText('Tarjeta débito')).toBeOnTheScreen();
    expect(screen.getByText('Hoy')).toBeOnTheScreen();
  });

  it('la nota es opcional: se puede guardar sin escribirla', async () => {
    await open();
    await fireEvent.press(screen.getByText('Guardar'));
    expect(onSave).toHaveBeenCalledTimes(1);
  });

  it('limita la nota a 200 caracteres', async () => {
    await open();

    await fireEvent.changeText(screen.getByLabelText('Nota'), 'x'.repeat(MAX_DESCRIPTION + 50));

    expect(onChange).toHaveBeenCalledWith('x'.repeat(MAX_DESCRIPTION));
  });

  it('mientras guarda bloquea los botones', async () => {
    await open({ saving: true });

    await fireEvent.press(screen.getByText('Atrás'));

    expect(onBack).not.toHaveBeenCalled();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('muestra el error cuando falla el guardado', async () => {
    await open({ error: 'No pudimos guardar tu movimiento.' });

    expect(screen.getByRole('alert')).toBeOnTheScreen();
    expect(screen.getByText('No pudimos guardar tu movimiento.')).toBeOnTheScreen();
  });
});
