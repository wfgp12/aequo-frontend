import { t } from '@/lib/domain/texts';
import { ListState } from '@/components/cards/list-screen';
import { Text } from '@/components/ui/text';
import type { IndicatorFigures } from '@/lib/api/indicators';
import { hasContributions, isEmptyMonth, isOverspent, percentText } from '@/lib/domain/indicators';
import { useIndicators, useRangeIndicators } from '@/lib/hooks/use-indicators';
import { signedPesos } from '@/lib/utils/money';
import { View } from 'react-native';

/** Una fila se lee como una sola frase ("etiqueta, valor"); la ayuda, si hay, queda debajo y se lee aparte. */
function Row({ label, value, help }: { label: string; value: string; help?: string }) {
  return (
    <View className="gap-1">
      <View
        accessible
        accessibilityLabel={`${label}, ${value}`}
        className="min-h-11 flex-row items-center justify-between gap-3"
      >
        <Text>{label}</Text>
        <Text className="font-semibold">{value}</Text>
      </View>
      {help ? <Text variant="muted">{help}</Text> : null}
    </View>
  );
}

/** Los textos que dicen «mes» en un mes y «periodo» en un rango de fechas. */
const wording = (range: boolean) =>
  range
    ? {
        title: t('periodIndicatorsTitle'),
        left: t('leftThisPeriod'),
        overspent: t('overspentPeriod'),
        noBase: t('noBasePeriod'),
      }
    : {
        title: t('indicatorsTitle'),
        left: t('leftThisMonth'),
        overspent: t('overspentMonth'),
        noBase: t('noBaseForPercentages'),
      };

type Words = ReturnType<typeof wording>;

function Figures({ data, words }: { data: IndicatorFigures; words: Words }) {
  const { committedPercentage, savedPercentage } = data;
  const contributions = hasContributions(data);

  return (
    <View className="gap-2">
      <Row label={t('ownIncome')} value={signedPesos(data.ownIncome)} />
      {contributions ? (
        <>
          <Row label={t('deductedContributions')} value={signedPesos(data.deductedContributions)} />
          <Row label={t('netIncome')} value={signedPesos(data.netOwnIncome)} />
          <Text variant="muted">{t('contributionsNote')}</Text>
        </>
      ) : null}
      <Row label={t('moneyOut')} value={signedPesos(data.expenses)} help={t('moneyOutHelp')} />
      <Row label={words.left} value={signedPesos(data.savings)} />
      {contributions ? <Text variant="muted">{t('indicatorsSavingsNote')}</Text> : null}
      {committedPercentage !== null ? (
        <Row label={t('spentOfIncome')} value={percentText(committedPercentage)} />
      ) : null}
      {savedPercentage !== null ? (
        <Row label={t('savedOfIncome')} value={percentText(savedPercentage)} />
      ) : null}
      {committedPercentage === null && savedPercentage === null ? (
        <Text variant="muted">{words.noBase}</Text>
      ) : null}
      {isOverspent(data) ? <Text variant="muted">{words.overspent}</Text> : null}
      {data.borrowedMoney > 0 ? (
        <Row
          label={t('moneyReceived')}
          value={signedPesos(data.borrowedMoney)}
          help={t('receivedNote')}
        />
      ) : null}
    </View>
  );
}

type Source = ReturnType<typeof useIndicators> | ReturnType<typeof useRangeIndicators>;

/** La tarjeta con sus estados (cargando, error, vacío, cifras); es la misma para un mes y para un rango. */
function IndicatorsCard({ source, range }: { source: Source; range: boolean }) {
  const { data } = source;
  const words = wording(range);

  return (
    <View className="min-h-96 gap-3 rounded-xl border border-border bg-card p-4">
      <Text variant="large" accessibilityRole="header">
        {words.title}
      </Text>
      <ListState
        loadingLabel={t('loadingIndicators')}
        loading={source.loading}
        failure={source.failure}
        onRetry={source.reload}
      >
        {data ? (
          isEmptyMonth(data) ? (
            <Text variant="muted" className="py-6 text-center">
              {t('noTransactions')}
            </Text>
          ) : (
            <Figures data={data} words={words} />
          )
        ) : null}
      </ListState>
    </View>
  );
}

/**
 * Tarjeta "Indicadores del mes" (RF-43) de Reportes: lo que ingresó por su cuenta, lo que salió, lo que le quedó y los
 * dos porcentajes. Las cifras son las del backend; el dinero recibido va siempre aparte y nunca se llama ingreso (ADR-014).
 */
export function IndicatorsPanel({ month }: { month: string }) {
  return <IndicatorsCard source={useIndicators(month)} range={false} />;
}

/** La misma tarjeta para un rango de fechas («Indicadores del periodo»), con las cifras de ese rango. */
export function RangeIndicatorsPanel({ from, to }: { from: string; to: string }) {
  return <IndicatorsCard source={useRangeIndicators(from, to)} range />;
}

/** Los indicadores del periodo elegido en Reportes: del mes o del rango de fechas, según `period`. */
export function PeriodIndicators({
  period,
}: {
  period: { month: string } | { from: string; to: string };
}) {
  return 'month' in period ? (
    <IndicatorsPanel month={period.month} />
  ) : (
    <RangeIndicatorsPanel from={period.from} to={period.to} />
  );
}
