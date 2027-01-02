import { pressedState } from '@/lib/utils/a11y';
import { t } from '@/lib/domain/texts';
import { PercentageField } from '@/components/savings/percentage-field';
import { DeleteDialog } from '@/components/cards/delete-dialog';
import { useFeedback } from '@/components/common/feedback';
import { AmountField } from '@/components/common/amount-field';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import {
  updateGoal,
  createGoal,
  deleteGoal,
  getMonthGoal,
  type SavingsGoal,
  type GoalType,
} from '@/lib/api/savings';
import {
  isKeyReused,
  isApiStatus,
  isCase,
  changeErrorMessage,
  inProgressText,
  hasCode,
  isResourceGone,
} from '@/lib/domain/errors';
import { cn } from '@/lib/utils/utils';
import { randomUUID } from 'expo-crypto';
import { NavigationContext } from 'expo-router/react-navigation';
import { useContext, useEffect, useRef, useState } from 'react';
import { Lock, Pressable } from '@/components/ui/lock';
import { ActivityIndicator, View } from 'react-native';

const TYPES: { type: GoalType; name: string }[] = [
  { type: 'FIXED_AMOUNT', name: t('goalAsAmount') },
  { type: 'PERCENTAGE', name: t('percentage') },
];

const HELP: Record<GoalType, string> = {
  FIXED_AMOUNT: t('amountHelp'),
  PERCENTAGE: t('percentageHelp'),
};

const GENERAL_ERROR = t('saveGoalFailed');

const removeErrorMessage = (e: unknown) =>
  isCase(e, 409, 'GOAL_HAS_SAVINGS')
    ? t('goalHasSavings')
    : changeErrorMessage(e, t('removeGoalFailed'));

type ParseResult = { value: number } | { error: string };

/** El valor escrito como número (monto en pesos o porcentaje con coma), o el aviso de por qué no se puede guardar. */
function parseValue(type: GoalType, text: string): ParseResult {
  const value = Number(text.replace(',', '.')) || 0;
  if (value <= 0)
    return {
      error: type === 'FIXED_AMOUNT' ? t('amountRequired') : t('percentageRequired'),
    };
  if (type === 'PERCENTAGE' && value > 100) return { error: t('percentageTooHigh') };
  return { value };
}

/** El valor de la meta como lo muestra el campo: pesos, o porcentaje con coma decimal. */
function valueText(goal: SavingsGoal) {
  return goal.goalType === 'FIXED_AMOUNT'
    ? String(goal.targetValue)
    : String(goal.targetValue).replace('.', ',');
}

function TypeSelector({ type, onSelect }: { type: GoalType; onSelect: (type: GoalType) => void }) {
  return (
    <View className="flex-row gap-2">
      {TYPES.map(({ type: value, name }) => (
        <Pressable
          key={value}
          accessibilityRole="button"
          accessibilityLabel={name}
          {...pressedState(type === value)}
          onPress={() => onSelect(value)}
          className={cn(
            'min-h-11 flex-1 items-center justify-center rounded-lg border border-input',
            type === value && 'border-primary bg-primary',
          )}
        >
          <Text className={cn('font-semibold', type === value && 'text-primary-foreground')}>
            {name}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

/** "Quitar meta" con su diálogo de confirmación: el diálogo se cierra solo cuando la meta ya no existe. */
function RemoveGoal({
  goalId,
  longMonth,
  onRemoved,
}: {
  goalId: string;
  longMonth: string;
  onRemoved: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  return (
    <>
      <Button variant="ghost" onPress={() => setConfirming(true)}>
        <Text>{t('removeGoal')}</Text>
      </Button>
      {confirming ? (
        <DeleteDialog
          title={t('removeGoalQuestion')}
          detail={t('removeGoalDetail')(longMonth)}
          confirmText={t('removeConfirm')}
          deleteItem={() => deleteGoal(goalId)}
          verb="takeOut"
          doneText={t('goalRemoved')}
          errorMessage={removeErrorMessage}
          onCancel={() => setConfirming(false)}
          onDeleted={onRemoved}
        />
      ) : null}
    </>
  );
}

type Props = {
  /** La meta del mes que ya está guardada, o null si todavía no hay. */
  initialGoal: SavingsGoal | null;
  /** YYYY-MM */
  month: string;
  /** "septiembre de 2026" */
  longMonth: string;
  /** La meta del mes cambió (o se descubrió que la del servidor es otra): quien la muestra debe refrescarse. */
  onGoalChanged: () => void;
};

/**
 * Formulario de la meta del mes: elegir monto o porcentaje, guardar (crea o edita) y quitar.
 * Solo envía lo escrito: el backend calcula todo lo demás.
 */
export function GoalForm({ initialGoal, month, longMonth, onGoalChanged }: Props) {
  const [goalId, setGoalId] = useState(initialGoal?.id ?? null);
  const [type, setType] = useState<GoalType>(initialGoal?.goalType ?? 'FIXED_AMOUNT');
  // Cada tipo recuerda su propio valor: un monto y un porcentaje no son comparables
  const [values, setValues] = useState<Record<GoalType, string>>({
    FIXED_AMOUNT: '',
    PERCENTAGE: '',
    ...(initialGoal && { [initialGoal.goalType]: valueText(initialGoal) }),
  });
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // Bandera síncrona: dos toques muy rápidos pueden entrar antes de que se repinte el botón
  const inFlight = useRef(false);
  const { toast, fail } = useFeedback(save);
  // En iOS, mientras guarda no se sale de la pantalla deslizando. Fuera de un navegador no hay nada que ajustar
  const navigation = useContext(NavigationContext);
  useEffect(() => {
    navigation?.setOptions({ gestureEnabled: !saving });
  }, [navigation, saving]);
  // Clave de la creación en curso: se reutiliza al reintentar y se renueva si cambia el tipo o el valor
  const attempt = useRef<{ type: GoalType; value: number; key: string } | null>(null);

  /** Muestra la meta que devolvió el backend (puede venir normalizada). */
  function showGoal(goal: SavingsGoal) {
    setGoalId(goal.id);
    setType(goal.goalType);
    setValues((v) => ({ ...v, [goal.goalType]: valueText(goal) }));
  }

  function change(action: () => void) {
    action();
    setNotice(null);
  }

  async function submit(value: number) {
    if (goalId) return updateGoal(goalId, { goalType: type, targetValue: value });
    if (attempt.current?.type !== type || attempt.current.value !== value)
      attempt.current = { type, value, key: randomUUID() };
    const created = await createGoal(
      { goalType: type, targetValue: value, period: month },
      attempt.current.key,
    );
    attempt.current = null;
    return created;
  }

  const failed = (e: unknown, text: string) => fail(e, text, 'save', { written: true });

  // Otra pestaña o dispositivo ya creó la meta del mes: se muestra la que está guardada
  async function showSaved(conflict: unknown) {
    try {
      const existing = await getMonthGoal(month);
      // Si ya no está (la quitaron justo después), se conserva lo escrito y el siguiente guardado crea
      if (existing) showGoal(existing);
      failed(conflict, t('goalAlreadyExists'));
    } catch (e) {
      failed(e, GENERAL_ERROR);
    }
  }

  async function explainFailure(e: unknown) {
    // Un 401 ya cerró la sesión y la app vuelve al login; aquí solo se explican los demás fallos
    if (isApiStatus(e, 401)) return;
    if (isKeyReused(e)) attempt.current = null;
    // La meta sigue en proceso: no se recarga ni se reemplaza lo escrito
    if (hasCode(e, 'IDEMPOTENCY_IN_PROGRESS')) return failed(e, inProgressText('meta'));
    if (goalId && isResourceGone(e)) {
      // La meta la quitaron en otro lado: lo escrito se conserva y el siguiente guardado crea una nueva
      setGoalId(null);
      onGoalChanged();
      return failed(
        e,
        isCase(e, 404, 'GOAL_NOT_FOUND') ? t('goalGone') : changeErrorMessage(e, GENERAL_ERROR),
      );
    }
    if (!goalId && isCase(e, 409, 'GOAL_ALREADY_EXISTS')) {
      onGoalChanged();
      return showSaved(e);
    }
    failed(e, changeErrorMessage(e, GENERAL_ERROR));
  }

  async function save() {
    if (inFlight.current) return;
    const parsedValue = parseValue(type, values[type]);
    if ('error' in parsedValue) return setNotice(parsedValue.error);
    inFlight.current = true;
    setNotice(null);
    setSaving(true);
    try {
      showGoal(await submit(parsedValue.value));
      toast(t('goalSaved'));
      onGoalChanged();
    } catch (e) {
      await explainFailure(e);
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  function onRemoved() {
    setGoalId(null);
    setValues({ FIXED_AMOUNT: '', PERCENTAGE: '' });
    setType('FIXED_AMOUNT');
    attempt.current = null;
    setNotice(null);
    onGoalChanged();
  }

  return (
    <Lock locked={saving}>
      <TypeSelector type={type} onSelect={(next) => change(() => setType(next))} />

      <View>
        <Text variant="muted" className="mb-1 text-xs font-semibold">
          {t('monthlyGoal')}
        </Text>
        {type === 'FIXED_AMOUNT' ? (
          <AmountField
            value={values.FIXED_AMOUNT}
            onChange={(value) => change(() => setValues((v) => ({ ...v, FIXED_AMOUNT: value })))}
            className="h-12 rounded-lg border border-border bg-card px-3"
          />
        ) : (
          <PercentageField
            value={values.PERCENTAGE}
            onChange={(text) => change(() => setValues((v) => ({ ...v, PERCENTAGE: text })))}
            className="h-12 rounded-lg border border-border bg-card px-3"
          />
        )}
        <Text variant="muted" className="mt-2 text-xs">
          {HELP[type]}
        </Text>
      </View>

      <Text variant="muted" className="text-xs">
        {t('goalForMonth')(longMonth)}
      </Text>

      {notice ? (
        <Text variant="muted" role="alert" className="text-center text-xs text-destructive">
          {notice}
        </Text>
      ) : null}

      <Button
        className="h-[50px] w-full"
        disabled={saving}
        onPress={() => {
          void save();
        }}
      >
        {saving ? <ActivityIndicator /> : <Text className="font-semibold">{t('saveGoal')}</Text>}
      </Button>

      {goalId ? <RemoveGoal goalId={goalId} longMonth={longMonth} onRemoved={onRemoved} /> : null}
    </Lock>
  );
}
