import { DebtFigures } from '@/components/common/debt-figures';
import { CardStatus } from '@/components/common/card-status';
import { Card } from '@/components/home/card';
import { HomeLink } from '@/components/home/home-link';
import { Progress } from '@/components/ui/progress';
import { Text } from '@/components/ui/text';
import type { IndicatorFigures } from '@/lib/api/indicators';
import type { SavingsProgress } from '@/lib/api/savings';
import { percentText } from '@/lib/domain/indicators';
import { t } from '@/lib/domain/texts';
import { useDebtSummary } from '@/lib/hooks/use-debt-summary';
import {
  useMonthIndicators,
  useMonthReport,
  useMonthSavings,
  usePreviousBalance,
  useRangeIndicators,
  useRangeReport,
} from '@/lib/hooks/use-home-data';
import { capitalizedMonthName } from '@/lib/utils/dates';
import type { LoadFailure } from '@/lib/hooks/use-remote-resource';
import { signedPesos } from '@/lib/utils/money';
import { View } from 'react-native';

/** Las cifras de un mes o de un rango: «Ingresos» y «Egresos» se dibujan igual con cualquiera de las dos. */
type IndicatorsSource = {
  data: IndicatorFigures | null;
  loading: boolean;
  failure: LoadFailure | null;
  reload: () => void;
};

const Amount = ({ value }: { value: number }) => (
  <Text className="text-2xl font-bold">{signedPesos(value)}</Text>
);

/** El balance del mes y, debajo, el del mes anterior como monto (sale tal cual del backend). */
function MonthBalanceCard({ month, className }: { month: string; className?: string }) {
  const report = useMonthReport(month);
  const previous = usePreviousBalance(month);

  return (
    <Card title={t('homeBalanceMonth')} className={className}>
      <CardStatus kind="balance" source={report}>
        {report.data ? <Amount value={report.data.balance} /> : null}
        {previous.balance !== null ? (
          <Text variant="muted">
            {t('homePreviousBalance')(
              capitalizedMonthName(previous.month),
              signedPesos(previous.balance),
            )}
          </Text>
        ) : null}
      </CardStatus>
    </Card>
  );
}

/** El ingreso propio; el dinero recibido va aparte y nunca se suma ni se llama ingreso (ADR-014). */
function IncomeCard({
  indicators,
  className,
}: {
  indicators: IndicatorsSource;
  className?: string;
}) {
  const { data } = indicators;

  return (
    <Card title={t('incomePlural')} className={className}>
      <CardStatus kind="income" source={indicators}>
        {data ? <Amount value={data.ownIncome} /> : null}
        {data && data.borrowedMoney > 0 ? (
          <Text variant="muted">{t('homeReceived')(signedPesos(data.borrowedMoney))}</Text>
        ) : null}
      </CardStatus>
    </Card>
  );
}

function ExpensesCard({
  indicators,
  className,
}: {
  indicators: IndicatorsSource;
  className?: string;
}) {
  return (
    <Card title={t('expensePlural')} className={className}>
      <CardStatus kind="expenses" source={indicators}>
        {indicators.data ? <Amount value={indicators.data.expenses} /> : null}
      </CardStatus>
    </Card>
  );
}

/** «% de ingresos» ahorrado: sin base (null) se dice, nunca se muestra como 0 %; si falló la consulta, no se ve. */
function SavedPercentage({ indicators }: { indicators: IndicatorFigures | null }) {
  if (!indicators) return null;
  return (
    <Text variant="muted">
      {indicators.savedPercentage === null
        ? t('homeNoIncomeBase')
        : t('homeSavedOfIncome')(percentText(indicators.savedPercentage))}
    </Text>
  );
}

function SavingsFigures({
  progress,
  indicators,
}: {
  progress: SavingsProgress;
  indicators: IndicatorFigures | null;
}) {
  const { monthSavings, goal, progressPercentage } = progress;

  return (
    <View className="gap-2">
      <Amount value={monthSavings} />
      <SavedPercentage indicators={indicators} />
      {goal && progressPercentage !== null ? (
        <>
          <Progress value={progressPercentage} label={t('homeSavingsProgress')} />
          <Text variant="muted">
            {t('homeGoalProgress')(percentText(progressPercentage), signedPesos(goal.goalAmount))}
          </Text>
        </>
      ) : (
        <HomeLink
          label={goal ? t('seeSavingsGoal') : t('setSavingsGoal')}
          href="/savings-goal"
          className="self-start"
        />
      )}
    </View>
  );
}

function SavingsCard({
  month,
  indicators,
  className,
}: {
  month: string;
  indicators: IndicatorsSource;
  className?: string;
}) {
  const savings = useMonthSavings(month);

  return (
    <Card title={t('homeSavingsTitle')} className={className}>
      <CardStatus kind="savings" source={savings}>
        {savings.data ? (
          <SavingsFigures progress={savings.data} indicators={indicators.data} />
        ) : null}
      </CardStatus>
    </Card>
  );
}

/** Deuda pendiente a hoy: las cifras cargan y fallan solas; los accesos al detalle se ven siempre. */
function DebtCard() {
  const debt = useDebtSummary();

  return (
    <Card title={t('homeDebtTitle')}>
      <CardStatus kind="debt" source={debt}>
        {debt.data ? <DebtFigures data={debt.data} totalFirst /> : null}
      </CardStatus>
      <HomeLink label={t('cards')} name={t('seeCards')} href="/cards" />
      <HomeLink label={t('loans')} name={t('seeLoans')} href="/loans" />
    </Card>
  );
}

/** Las tarjetas del modo Mes. En escritorio, las cuatro cifras en una fila y la deuda debajo; en móvil, en columna. */
export function MonthCards({ month, desktop }: { month: string; desktop: boolean }) {
  const indicators = useMonthIndicators(month);

  if (desktop) {
    return (
      <View className="gap-4">
        <View className="flex-row gap-4">
          <MonthBalanceCard month={month} className="flex-1" />
          <IncomeCard indicators={indicators} className="flex-1" />
          <ExpensesCard indicators={indicators} className="flex-1" />
          <SavingsCard month={month} indicators={indicators} className="flex-1" />
        </View>
        <DebtCard />
      </View>
    );
  }
  return (
    <View className="gap-3">
      <MonthBalanceCard month={month} />
      <IncomeCard indicators={indicators} />
      <ExpensesCard indicators={indicators} />
      <DebtCard />
      <SavingsCard month={month} indicators={indicators} />
    </View>
  );
}

/** Las tarjetas del modo Rango: el balance del reporte del periodo; ingresos y egresos, de los indicadores del rango. */
export function RangeCards({ from, to, desktop }: { from: string; to: string; desktop: boolean }) {
  const report = useRangeReport(from, to);
  const indicators = useRangeIndicators(from, to);
  const className = desktop ? 'flex-1' : undefined;

  return (
    <View className={desktop ? 'flex-row gap-4' : 'gap-3'}>
      <Card title={t('homeBalancePeriod')} className={className}>
        <CardStatus kind="balance" source={report}>
          {report.data ? <Amount value={report.data.balance} /> : null}
        </CardStatus>
      </Card>
      <IncomeCard indicators={indicators} className={className} />
      <ExpensesCard indicators={indicators} className={className} />
    </View>
  );
}
