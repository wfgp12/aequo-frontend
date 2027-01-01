import { fireEvent, screen } from 'expo-router/testing-library';
import { Keyboard } from 'react-native';
import { homeQueryReply, GENERATION } from './helpers/generation-fetch';
import { MOBILE, openApp, reply, resetApp, startRegister } from './helpers/navigation';
import { VIEW_ALL } from './helpers/cards';
import { expectAmount } from './helpers/amount';

// El registro de un movimiento en móvil (criteria/12-ajustes-iphone.md, CA-RF49-21 y CA-RF49-22, issue #138): la
// confirmación «¡Listo!» trae la marca de éxito y, en el primer paso, tocar fuera del monto cierra el teclado. El
// teclado que sube el contenido se revisa a mano en el iPhone. Se prueba con la app real: solo se simulan
// Firebase/Google, el almacenamiento y `fetch`.
jest.mock('@/global.css', () => ({}));
jest.mock('react-native-gifted-charts', () => ({
  BarChart: () => null,
  LineChart: () => null,
  PieChart: () => null,
}));
jest.mock('@/lib/session/firebase', () => ({
  auth: { signOut: jest.fn().mockResolvedValue(undefined) },
}));
jest.mock('@/lib/session/google-sign-in', () => ({ signInWithGoogle: jest.fn() }));
jest.mock('@/lib/session/session-storage', () => require('./helpers/navigation').storageMock());

const fetchMock = jest.fn();
const FOOD = {
  id: 'c1',
  name: 'Alimentación',
  type: 'EXPENSE',
  isDefault: true,
  systemKey: 'FOOD',
  icon: 'TAG' as const,
  entries: 0,
  usageCount: 0,
};

function backend() {
  globalThis.fetch = fetchMock as unknown as typeof fetch;
  fetchMock.mockReset().mockImplementation(async (url: string, init: { method: string }) => {
    if (GENERATION.test(url)) return reply(201, { items: [] });
    const home = homeQueryReply(url, init);
    if (home) return home;
    if (url.includes('/categories?type=EXPENSE')) return reply(200, { items: [FOOD] });
    if (url.endsWith('/transactions') && init.method === 'POST') {
      return reply(201, { id: 't1', flowType: 'REGULAR', createdAt: '2026-09-17T10:00:00Z' });
    }
    return reply(404, { message: 'no simulado' });
  });
}

/** Del Inicio al primer paso del registro de un egreso. */
async function openFirstStep() {
  await openApp('/', { width: MOBILE });
  await startRegister('EXPENSE');
  return screen.findByText('¿Cuánto gastaste?');
}

beforeEach(() => {
  resetApp();
  backend();
});
afterEach(() => jest.restoreAllMocks());

describe('Registrar un movimiento en móvil', () => {
  it('CA-RF49-21 al guardar un movimiento la confirmación trae la marca de éxito; antes de guardar no', async () => {
    await openFirstStep();
    await fireEvent.changeText(screen.getByLabelText('Monto en pesos'), '4500000');
    await fireEvent.press(screen.getByText('Siguiente'));
    await fireEvent.press(await screen.findByLabelText('Alimentación'));
    await fireEvent.press(await screen.findByLabelText('Tarjeta débito'));
    await fireEvent.press(await screen.findByRole('button', { name: 'Hoy' }));
    await screen.findByText('Resumen');
    expect(screen.queryByTestId('success-check', VIEW_ALL)).toBeNull();

    await fireEvent.press(screen.getByText('Guardar'));
    await screen.findByText('¡Listo!');

    expect(screen.getByTestId('success-check', VIEW_ALL)).toBeOnTheScreen();
  });

  it('CA-RF49-22 en el primer paso, tocar fuera del monto cierra el teclado', async () => {
    const dismiss = jest.spyOn(Keyboard, 'dismiss');
    const question = await openFirstStep();
    expect(dismiss).not.toHaveBeenCalled();

    await fireEvent.press(question);

    expect(dismiss).toHaveBeenCalledTimes(1);
  });

  it('CA-RF49-22 tocar fuera del monto no cambia el paso ni borra lo escrito', async () => {
    const question = await openFirstStep();
    await fireEvent.changeText(screen.getByLabelText('Monto en pesos'), '4500000');

    await fireEvent.press(question);

    expect(screen.getByText('1 de 5')).toBeOnTheScreen();
    expectAmount(screen.getByLabelText('Monto en pesos'), '$ 45.000,00');
  });
});
