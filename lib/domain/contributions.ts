import { t } from '@/lib/domain/texts';
import type {
  ContributionSettings,
  ContributionSettingsData,
  ContributionsSummary,
} from '@/lib/api/contributions';
import { amountText, sentAmount } from '@/lib/domain/budgets';
import { failureMessage } from '@/lib/domain/errors';
import type { LoadFailure } from '@/lib/hooks/use-remote-list';
import type { ParseResult } from '@/lib/hooks/use-save-sheet';
import { LANGUAGE } from '@/lib/utils/language';

// Reglas de presentación de los aportes de seguridad social: qué se valida antes de llamar al backend y cómo se
// escriben los porcentajes. No calcula dinero (RNF-11): el resumen llega del backend; aquí solo se valida que los
// tres porcentajes no pasen de 100 y se compara lo descontado con lo que se debía descontar, para decidir una frase.

const DECIMALS = 3;
const MAX_PERCENTAGE = 100;
/** El separador decimal que se muestra: coma en español y punto en inglés (el campo acepta ambos al escribir). */
const SEPARATOR = LANGUAGE === 'en' ? '.' : ',';
const VALID_PERCENTAGE = /^\d*([.,]\d{1,3})?$/;

export const settingsLoadFailure = (e: unknown): LoadFailure => ({
  message: failureMessage(e, t('settingsLoadFailed')),
  retry: true,
});

export const summaryLoadFailure = (e: unknown): LoadFailure => ({
  message: failureMessage(e, t('summaryLoadFailed')),
  retry: true,
});

/** Lo que se escribe en un porcentaje: solo dígitos y un separador (coma o punto), con hasta tres decimales. */
export function typedPercentage(text: string) {
  const [integer, ...rest] = text
    .replace(/\./g, ',')
    .replace(/[^\d,]/g, '')
    .split(',');
  return rest.length ? `${integer}${SEPARATOR}${rest.join('').slice(0, DECIMALS)}` : integer;
}

/** Los campos de la pantalla, todos como texto (el interruptor aparte). */
export type SettingsFields = {
  active: boolean;
  health: string;
  pension: string;
  arl: string;
  /** Pesos, solo dígitos. */
  base: string;
};

const percentageText = (percentage: number) => String(percentage).replace('.', SEPARATOR);

/**
 * Lo que muestran los campos: si nunca se guardó, vacíos (se ve su ayuda); si ya se guardó, cada valor, también un
 * cero. Los porcentajes se ven tal como llegan y solo el monto se redondea al peso.
 */
export function settingsFields(settings: ContributionSettings): SettingsFields {
  const saved = settings.updatedAt !== null;
  return {
    active: settings.active,
    health: saved ? percentageText(settings.healthPercentage) : '',
    pension: saved ? percentageText(settings.pensionPercentage) : '',
    arl: saved ? percentageText(settings.arlPercentage) : '',
    base: saved ? amountText(settings.contributionBase) : '',
  };
}

const toNumber = (text: string) => Number(text.replace(',', '.'));
// Los porcentajes se comparan en milésimas enteras: sumarlos como decimales fallaría por redondeo (33,333 × 3)
const thousandths = (percentage: number) => Math.round(percentage * 10 ** DECIMALS);

/** Lo escrito, con el primer aviso que corresponde: porcentaje incompleto, fuera de 0 a 100 y, al final, la suma. */
export function parseSettings(
  fields: SettingsFields,
  saved: ContributionSettings,
): ParseResult<ContributionSettingsData> {
  const texts = [fields.health, fields.pension, fields.arl];
  // Vacío no es 0: se pide escribirlo (CA-RF45-F31). Una coma sola sigue siendo «no válido»
  if (texts.includes('')) return { error: t('emptyPercentage') };
  if (!texts.every((text) => VALID_PERCENTAGE.test(text))) return { error: t('invalidPercentage') };
  const [healthPercentage, pensionPercentage, arlPercentage] = texts.map(toNumber);
  const parts = [healthPercentage, pensionPercentage, arlPercentage].map(thousandths);
  const limit = thousandths(MAX_PERCENTAGE);
  if (parts.some((part) => part > limit)) return { error: t('percentageOutOfRange') };
  if (parts.reduce((sum, part) => sum + part, 0) > limit) return { error: t('percentagesTooHigh') };
  return {
    data: {
      active: fields.active,
      contributionBase: sentAmount(fields.base, saved.contributionBase),
      healthPercentage,
      pensionPercentage,
      arlPercentage,
    },
  };
}

/** Nada cambió respecto de lo que trajo o guardó el backend (un valor con decimales sin tocar cuenta como sin cambio). */
export const isUnchanged = (data: ContributionSettingsData, saved: ContributionSettings) =>
  (Object.keys(data) as (keyof ContributionSettingsData)[]).every(
    (key) => data[key] === saved[key],
  );

/** Solo se avisa si lo descontado es menor que lo que correspondía: los dos valores tal como llegan, sin redondear. */
export const fallsShort = ({ deducted, total }: ContributionsSummary) => deducted < total;
