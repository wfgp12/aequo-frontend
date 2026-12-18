import {
  getContributionSettings,
  getContributionsSummary,
  putContributionSettings,
} from '@/lib/api/contributions';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { SETTINGS, SUMMARY } from './contributions-data';
import { resetRouter } from './router-mock';

// Ayudas de las pruebas de Seguridad social (criteria/07-income-contributions.md). No son pruebas: Jest solo corre
// los archivos *.test.ts(x). El archivo de prueba que las usa simula `@/lib/api/contributions`.

export const api = {
  settings: jest.mocked(getContributionSettings),
  put: jest.mocked(putContributionSettings),
  summary: jest.mocked(getContributionsSummary),
};

export function resetApi() {
  Object.values(api).forEach((mock) => mock.mockReset());
  resetRouter();
  api.settings.mockResolvedValue(SETTINGS);
  api.summary.mockResolvedValue(SUMMARY);
  api.put.mockResolvedValue(SETTINGS);
}

export const SAVE = 'Guardar configuración';

export const health = () => screen.getByLabelText('% Salud');
export const pension = () => screen.getByLabelText('% Pensión');
export const arl = () => screen.getByLabelText('% ARL');
export const base = () => screen.getByLabelText('Base de cotización mensual');
export const activeSwitch = () => screen.getByRole('switch', { name: 'Descontar automáticamente' });
export const saveButton = () => screen.getByRole('button', { name: SAVE });

export const write = (field: () => ReturnType<typeof screen.getByLabelText>, value: string) =>
  fireEvent.changeText(field(), value);

/** Abre la pantalla (el componente se pasa por el archivo de prueba) y espera el formulario. */
export async function showForm(element: React.ReactElement) {
  await render(element);
  await screen.findByRole('button', { name: SAVE });
}

/** Los cuatro campos de número, de arriba abajo. */
export const fields = () => [health(), pension(), arl(), base()];

/** Escribe los cuatro valores (cada uno como texto) y deja el interruptor como está. */
export async function writeAll(
  [healthText, pensionText, arlText, baseText]: [string, string, string, string],
) {
  await write(health, healthText);
  await write(pension, pensionText);
  await write(arl, arlText);
  await write(base, baseText);
}
