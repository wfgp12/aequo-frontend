import { t } from '@/lib/domain/texts';
import { ListState } from '@/components/cards/list-screen';
import { Text } from '@/components/ui/text';
import type { Indicators } from '@/lib/api/indicators';
import { hasContributions, isEmptyMonth, isOverspent, percentText } from '@/lib/domain/indicators';
import { useIndicators } from '@/lib/hooks/use-indicators';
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

function Figures({ data }: { data: Indicators }) {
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
      <Row label={t('leftThisMonth')} value={signedPesos(data.savings)} />
      {contributions ? <Text variant="muted">{t('indicatorsSavingsNote')}</Text> : null}
      {committedPercentage !== null ? (
        <Row label={t('spentOfIncome')} value={percentText(committedPercentage)} />
      ) : null}
      {savedPercentage !== null ? (
        <Row label={t('savedOfIncome')} value={percentText(savedPercentage)} />
      ) : null}
      {committedPercentage === null && savedPercentage === null ? (
        <Text variant="muted">{t('noBaseForPercentages')}</Text>
      ) : null}
      {isOverspent(data) ? <Text variant="muted">{t('overspentMonth')}</Text> : null}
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

/**
 * Tarjeta "Indicadores del mes" (RF-43) de Reportes: lo que ingresó por su cuenta, lo que salió, lo que le quedó y los
 * dos porcentajes. Las cifras son las del backend; el dinero recibido va siempre aparte y nunca se llama ingreso (ADR-014).
 */
export function IndicatorsPanel({ month }: { month: string }) {
  const indicators = useIndicators(month);
  const { data } = indicators;

  return (
    <View className="gap-3 rounded-xl border border-border bg-card p-4">
      <Text variant="large" accessibilityRole="header">
        {t('indicatorsTitle')}
      </Text>
      <ListState
        loadingLabel={t('loadingIndicators')}
        loading={indicators.loading}
        failure={indicators.failure}
        onRetry={indicators.reload}
      >
        {data ? (
          isEmptyMonth(data) ? (
            <Text variant="muted" className="py-6 text-center">
              {t('noTransactions')}
            </Text>
          ) : (
            <Figures data={data} />
          )
        ) : null}
      </ListState>
    </View>
  );
}
