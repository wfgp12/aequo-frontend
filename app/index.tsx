import { type PeriodMode } from '@/components/common/mode-tabs';
import { HomeLink } from '@/components/home/home-link';
import { HomeSkeleton } from '@/components/home/home-skeleton';
import { LatestTransactions } from '@/components/home/latest-transactions';
import { PeriodBar } from '@/components/home/period-bar';
import { RegisterButtons } from '@/components/home/register-buttons';
import { MonthCards, RangeCards } from '@/components/home/summary-cards';
import { Text } from '@/components/ui/text';
import { homeView, rangeOf, type RangeMonths } from '@/lib/domain/home';
import { isDesktop } from '@/lib/domain/navigation';
import { t } from '@/lib/domain/texts';
import { useLatestTransactions } from '@/lib/hooks/use-home-data';
import { useSharedMonth } from '@/lib/hooks/use-shared-month';
import { useSession } from '@/lib/session/session';
import { cn } from '@/lib/utils/utils';
import { useState } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';

/** Sin ningún movimiento registrado: el texto de ayuda y, en móvil, los botones para el primero (en escritorio, la barra lateral). */
function EmptyHome({ desktop }: { desktop: boolean }) {
  return (
    <View className="items-center gap-3 py-10">
      <View className="size-32 rounded-full bg-muted" />
      <Text variant="h4" className="text-center">
        {t('homeEmptyTitle')}
      </Text>
      <Text variant="muted" className="text-center">
        {t('homeEmptyHelp')}
      </Text>
      {desktop ? null : <RegisterButtons />}
    </View>
  );
}

/**
 * Inicio: el resumen del mes (o de los últimos 3, 6 o 12 meses) y los últimos movimientos. Todas las cifras las
 * entrega el backend; aquí solo se eligen el periodo y la forma de presentarlas (RNF-11). Cada tarjeta carga y falla por
 * su cuenta. Mientras llega la primera lista de movimientos se ve un esqueleto; sin movimientos registrados, el estado vacío, sin selector de periodo.
 */
export default function Home() {
  const { session } = useSession();
  const desktop = isDesktop(useWindowDimensions().width);
  const [month, setMonth] = useSharedMonth();
  // El rango no se comparte con Reportes y el Inicio siempre abre en «Mes»
  const [mode, setMode] = useState<PeriodMode>('month');
  const [months, setMonths] = useState<RangeMonths>(3);
  const latest = useLatestTransactions();

  const name = session?.user.name;
  const range = rangeOf(months);
  const view = homeView(latest);

  return (
    <View className="flex-1 bg-background px-5 pt-12">
      <ScrollView
        className={cn('w-full flex-1 self-center', desktop ? 'max-w-[1040px]' : 'max-w-[420px]')}
        contentContainerClassName="gap-4 pb-8"
      >
        <Text variant="h3">{name ? t('greeting')(name) : t('greetingNoName')}</Text>

        {view === 'skeleton' ? (
          <HomeSkeleton desktop={desktop} />
        ) : view === 'empty' ? (
          <EmptyHome desktop={desktop} />
        ) : (
          <>
            <PeriodBar
              mode={mode}
              onModeChange={setMode}
              month={month}
              onMonthChange={setMonth}
              months={months}
              onMonthsChange={setMonths}
              rangeLabel={range.label}
              desktop={desktop}
            />
            {mode === 'month' ? (
              <MonthCards month={month} desktop={desktop} />
            ) : (
              <RangeCards from={range.from} to={range.to} desktop={desktop} />
            )}
            {desktop ? null : <RegisterButtons />}
            <HomeLink label={t('homeSeeReports')} href="/reports" className="self-start" />
            <LatestTransactions source={latest} />
          </>
        )}
      </ScrollView>
    </View>
  );
}
