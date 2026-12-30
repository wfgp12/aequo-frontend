import {
  getContributionSettings,
  getContributionsSummary,
  putContributionSettings,
} from '@/lib/api/contributions';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { SETTINGS, SUMMARY } from './contributions-data';
import { say } from './language';
import { resetRouter } from './router-mock';
import { keys } from './amount';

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
// Los nombres se buscan en el idioma activo de la prueba (español, o inglés si el archivo simula `expo-localization`).
const saveName = () => say(SAVE, 'Save settings');

export const health = () => screen.getByLabelText(say('% Salud', '% Health'));
export const pension = () => screen.getByLabelText(say('% Pensión', '% Pension'));
export const arl = () => screen.getByLabelText(say('% ARL', '% Occupational risk (ARL)'));
export const base = () =>
  screen.getByLabelText(say('Base de cotización mensual', 'Monthly contribution base'));
export const activeSwitch = () =>
  screen.getByRole('switch', { name: say('Descontar automáticamente', 'Deduct automatically') });
export const saveButton = () => screen.getByRole('button', { name: saveName() });

export const write = (field: () => ReturnType<typeof screen.getByLabelText>, value: string) =>
  fireEvent.changeText(field(), field === base ? keys(value) : value);

/** Abre la pantalla (el componente se pasa por el archivo de prueba) y espera el formulario. */
export async function showForm(element: React.ReactElement) {
  await render(element);
  await screen.findByRole('button', { name: saveName() });
}

/** Los cuatro campos de número, de arriba abajo. */
export const fields = () => [health(), pension(), arl(), base()];

/** Escribe los cuatro valores (cada uno como texto) y deja el interruptor como está. */
export async function writeAll([healthText, pensionText, arlText, baseText]: [
  string,
  string,
  string,
  string,
]) {
  await write(health, healthText);
  await write(pension, pensionText);
  await write(arl, arlText);
  await write(base, baseText);
}
