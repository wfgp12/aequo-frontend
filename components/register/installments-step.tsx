import { pressedState } from '@/lib/utils/a11y';
import { Input } from '@/components/ui/input';
import { t } from '@/lib/domain/texts';
import { MonthSelector } from '@/components/common/month-selector';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { Card } from '@/lib/api/cards';
import { formatPesos, digitsOnly } from '@/lib/utils/money';
import {
  parseInstallments,
  MAX_INSTALLMENTS,
  INSTALLMENT_NOTE,
  installmentsText,
  rateText,
  type InstallmentsChoice,
  type CardChoice,
} from '@/lib/domain/cards';
import { useInstallmentPreview, type PreviewState } from '@/lib/hooks/use-installment-preview';
import { cn } from '@/lib/utils/utils';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';

const PRESET = [1, 3, 6, 12];

type Props = {
  card: Card;
  /** Pesos que se van a pagar a cuotas. */
  value: number;
  choice: InstallmentsChoice;
  onChange: (changes: Partial<CardChoice>) => void;
  /** Con la estimación vigente a la vista, la que se mostrará en el resumen. */
  onNext: (preview: NonNullable<CardChoice['preview']>) => void;
  onBack: () => void;
};

function InstallmentOption({
  label,
  name,
  selectedDate,
  onPress,
}: {
  label: string;
  name: string;
  selectedDate: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name}
      {...pressedState(selectedDate)}
      onPress={onPress}
      className={cn(
        'h-11 min-w-14 items-center justify-center rounded-full border border-border px-4',
        selectedDate && 'border-foreground bg-foreground',
      )}
    >
      <Text className={cn('font-semibold', selectedDate && 'text-background')}>{label}</Text>
    </Pressable>
  );
}

/** Lo que el backend estima para lo elegido: cargando, el error, o la cuota (y su nota) con más de una cuota. */
function EstimatedInstallment({
  view,
  installments,
  onRetry,
}: {
  view: PreviewState;
  installments: number | null;
  onRetry: () => void;
}) {
  if (view.status === 'idle') return null;
  if (view.status === 'loading') {
    return (
      <View className="mt-4 flex-row items-center gap-2">
        <ActivityIndicator accessibilityLabel={t('calculatingInstallment')} />
        <Text variant="muted">{t('calculatingInstallment')}</Text>
      </View>
    );
  }
  if (view.status === 'failed') {
    return (
      <View className="mt-4 items-center gap-3">
        <Text variant="muted" role="alert" className="text-center text-destructive">
          {view.failure.message}
        </Text>
        {view.failure.retry ? (
          <Button variant="outline" onPress={onRetry}>
            <Text>{t('retry')}</Text>
          </Button>
        ) : null}
      </View>
    );
  }
  // Con una cuota y sin interés no hay nada que estimar; con interés, solo el backend sabe cuánto es
  if (installments === 1 && view.installment.interestFreeSingleInstallment) {
    return (
      <Text variant="muted" className="mt-4">
        {t('singleInstallmentNoInterest')}
      </Text>
    );
  }
  return (
    <View className="mt-4 rounded-xl bg-muted p-3">
      <View className="flex-row items-center justify-between">
        <Text variant="muted">{t('estimatedInstallment')}</Text>
        <Text className="font-semibold">{`$ ${formatPesos(view.installment.installment)} x ${installments}`}</Text>
      </View>
      <Text variant="muted" className="mt-1 text-xs">
        {INSTALLMENT_NOTE}
      </Text>
    </View>
  );
}

/** Las cuotas elegidas como número; null mientras lo escrito en "Otra" no es un número de 1 a 60. */
export const installmentCount = ({ custom, installments }: InstallmentsChoice) =>
  custom ? parseInstallments(installments) : Number(installments);

type FieldsProps = {
  choice: InstallmentsChoice;
  onChange: (changes: Partial<CardChoice>) => void;
  /** La cuota estimada para lo elegido, ya pedida al backend por quien dibuja esto. */
  view: PreviewState;
  onRetry: () => void;
};

/**
 * Lo que se elige de las cuotas: cuántas (1, 3, 6, 12 u otra de 1 a 60), el mes del primer pago y la cuota estimada
 * por el backend. Lo comparten el paso de móvil y el formulario de escritorio.
 */
export function InstallmentsFields({ choice, onChange, view, onRetry }: FieldsProps) {
  const { installments, custom, firstPayment } = choice;
  const count = installmentCount(choice);

  return (
    <View>
      <Text className="text-lg font-semibold">{t('howManyInstallments')}</Text>
      <View className="mt-3 flex-row flex-wrap gap-2">
        {PRESET.map((n) => (
          <InstallmentOption
            key={n}
            label={String(n)}
            name={installmentsText(n)}
            selectedDate={!custom && Number(installments) === n}
            onPress={() => onChange({ installments: String(n), custom: false })}
          />
        ))}
        <InstallmentOption
          label={t('other')}
          name={t('other')}
          selectedDate={custom}
          onPress={() => onChange({ custom: true, installments: custom ? installments : '' })}
        />
      </View>
      {custom ? (
        <>
          <Input
            value={installments}
            onChangeText={(text) => onChange({ installments: digitsOnly(text).slice(0, 2) })}
            keyboardType="number-pad"
            maxLength={2}
            accessibilityLabel={t('installmentCount')}
            placeholder={t('installmentCount')}
            className="mt-3 h-11 rounded-lg border border-input bg-background px-3 text-foreground"
          />
          {installments !== '' && count === null ? (
            <Text variant="muted" role="alert" className="mt-2 text-xs text-destructive">
              {t('installmentsRange')(MAX_INSTALLMENTS)}
            </Text>
          ) : null}
        </>
      ) : null}

      <Text className="mt-6 text-lg font-semibold">{t('firstPaymentQuestion')}</Text>
      <MonthSelector month={firstPayment} onChange={(month) => onChange({ firstPayment: month })} />

      <EstimatedInstallment view={view} installments={count} onRetry={onRetry} />
    </View>
  );
}

/**
 * Paso "¿Cuántas cuotas?" de la compra con tarjeta y del avance: cuotas (1, 3, 6, 12 u otra de 1 a 60), mes del primer
 * pago y la cuota estimada por el backend. Sin una estimación vigente no se puede avanzar.
 */
export function InstallmentsStep({ card, value, choice, onChange, onNext, onBack }: Props) {
  const { view, retry } = useInstallmentPreview(
    card.id,
    value,
    installmentCount(choice),
    choice.firstPayment,
  );

  return (
    <View className="flex-1">
      <ScrollView className="flex-1" keyboardShouldPersistTaps="handled">
        <Text variant="muted" className="mt-6 text-xs">
          {`${card.name} · ${rateText(card.effectiveAnnualRate)}`}
        </Text>
        <View className="mt-4">
          <InstallmentsFields choice={choice} onChange={onChange} view={view} onRetry={retry} />
        </View>
      </ScrollView>

      <View className="mt-3 flex-row gap-3">
        <Button variant="outline" className="h-[50px] flex-1" onPress={onBack}>
          <Text className="font-semibold">{t('back')}</Text>
        </Button>
        <Button
          className="h-[50px] flex-1"
          disabled={view.status !== 'ready'}
          onPress={() => {
            if (view.status === 'ready') onNext(view.installment);
          }}
        >
          <Text className="font-semibold">{t('next')}</Text>
        </Button>
      </View>
    </View>
  );
}
