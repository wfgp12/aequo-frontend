import { getIndicators, getIndicatorsRange } from '@/lib/api/indicators';
import { getComparisonReport, getPeriodReport } from '@/lib/api/reports';
import { getSavingsProgress } from '@/lib/api/savings';
import { listTransactions } from '@/lib/api/transactions';
import { sourceFailure } from '@/lib/domain/home';
import { useRemoteResource } from '@/lib/hooks/use-remote-resource';
import { subtractMonths } from '@/lib/utils/dates';
import { useCallback } from 'react';

// Las consultas del Inicio. Cada una carga y falla por su cuenta, se vuelve a pedir al recuperar el foco (para ver lo
// que se registró en otra pantalla) y descarta lo del mes o rango anterior al cambiar de periodo.

/** Los totales de un mes. */
export function useMonthReport(month: string) {
  const load = useCallback(() => getPeriodReport({ month }), [month]);
  return useRemoteResource(`month:${month}`, load, sourceFailure, true);
}

/** Los totales de un rango de fechas. */
export function useRangeReport(from: string, to: string) {
  const load = useCallback(() => getPeriodReport({ from, to }), [from, to]);
  return useRemoteResource(`range:${from}:${to}`, load, sourceFailure, true);
}

/** Ingreso propio, dinero recibido, egresos y % ahorrado de un mes. */
export function useMonthIndicators(month: string) {
  const load = useCallback(() => getIndicators(month), [month]);
  return useRemoteResource(month, load, sourceFailure, true);
}

/** Ingreso propio, dinero recibido y egresos de un rango de fechas (los egresos incluyen pagos de tarjeta y abonos a deudas). */
export function useRangeIndicators(from: string, to: string) {
  const load = useCallback(() => getIndicatorsRange(from, to), [from, to]);
  return useRemoteResource(`range:${from}:${to}`, load, sourceFailure, true);
}

/** El ahorro del mes y el avance de su meta. */
export function useMonthSavings(month: string) {
  const load = useCallback(() => getSavingsProgress(month), [month]);
  return useRemoteResource(month, load, sourceFailure, true);
}

/** El balance del mes anterior; si no se puede obtener (o ese mes no tuvo movimientos) es null y no se avisa. */
export function usePreviousBalance(month: string) {
  const previous = subtractMonths(month, 1);
  const load = useCallback(
    () => getComparisonReport('balance', { from: previous, to: previous }),
    [previous],
  );
  const { data } = useRemoteResource(previous, load, sourceFailure, true);
  return { month: previous, balance: data?.periods[0]?.balance ?? null };
}

const loadLatest = () => listTransactions();

/** Los movimientos más recientes, sin periodo: no cambian al cambiar de mes. */
export function useLatestTransactions() {
  return useRemoteResource('latest', loadLatest, sourceFailure, true);
}
