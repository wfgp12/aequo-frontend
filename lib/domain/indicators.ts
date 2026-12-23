import { t } from '@/lib/domain/texts';
import type { IndicatorFigures } from '@/lib/api/indicators';
import { failureMessage } from '@/lib/domain/errors';
import type { LoadFailure } from '@/lib/hooks/use-remote-resource';

// Reglas de presentación de los indicadores del mes. No calcula dinero ni porcentajes (RNF-11): todo llega del backend;
// aquí solo se redondea al mostrar y se compara un valor del servidor con 0 o con 100 para decidir qué se dice.

export const indicatorsLoadFailure = (e: unknown): LoadFailure => ({
  message: failureMessage(e, t('indicatorsLoadFailed')),
  retry: true,
});

/** Un mes sin ingreso propio, sin dinero recibido y sin egresos no tiene nada que mostrar. */
export const isEmptyMonth = ({ ownIncome, borrowedMoney, expenses }: IndicatorFigures) =>
  ownIncome === 0 && borrowedMoney === 0 && expenses === 0;

/** Los aportes solo se explican cuando de verdad quitaron algo del ingreso. */
export const hasContributions = ({ deductedContributions }: IndicatorFigures) =>
  deductedContributions > 0;

/** Gastó más de lo que ingresó: el porcentaje comprometido pasa de 100. */
export const isOverspent = ({ committedPercentage }: IndicatorFigures) =>
  committedPercentage !== null && committedPercentage > 100;

/** Entero al mostrarlo; un valor entre -0,5 y 0 se ve "0 %", nunca "-0 %". */
export const percentText = (percentage: number) => t('percentValue')(Math.round(percentage));
