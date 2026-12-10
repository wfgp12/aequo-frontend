import { PercentageField } from '@/components/savings/percentage-field';
import { RemoveGoalDialog } from '@/components/savings/remove-goal-dialog';
import { AmountField } from '@/components/common/amount-field';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import {
  updateGoal,
  createGoal,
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
import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

type Notice = { text: string; success?: boolean };

const TYPES: { type: GoalType; name: string }[] = [
  { type: 'FIXED_AMOUNT', name: 'Monto' },
  { type: 'PERCENTAGE', name: 'Porcentaje' },
];

const HELP: Record<GoalType, string> = {
  FIXED_AMOUNT:
    'Es lo que quieres que te quede cada mes después de restar tus egresos a tus ingresos.',
  PERCENTAGE:
    'Es la parte de tus ingresos que quieres que te quede cada mes, después de restar tus egresos.',
};

const GENERAL_ERROR = 'No pudimos guardar tu meta. Revisa el valor e inténtalo de nuevo.';

type ParseResult = { value: number } | { error: string };

/** El valor escrito como número (monto en pesos o porcentaje con coma), o el aviso de por qué no se puede guardar. */
function parseValue(type: GoalType, text: string): ParseResult {
  const value = Number(text.replace(',', '.')) || 0;
  if (value <= 0)
    return {
      error:
        type === 'FIXED_AMOUNT'
          ? 'Escribe un monto mayor que cero.'
          : 'Escribe un porcentaje mayor que 0.',
    };
  if (type === 'PERCENTAGE' && value > 100)
    return { error: 'El porcentaje no puede pasar de 100.' };
  return { value };
}

/** El valor de la meta como lo muestra el campo: pesos enteros, o porcentaje con coma decimal. */
function valueText(goal: SavingsGoal) {
  return goal.goalType === 'FIXED_AMOUNT'
    ? String(Math.round(goal.targetValue))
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
          accessibilityState={{ selected: type === value }}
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

function GoalNotice({ notice }: { notice: Notice | null }) {
  if (!notice) return null;
  return (
    <Text
      variant="muted"
      role={notice.success ? undefined : 'alert'}
      className={cn('text-center text-xs', !notice.success && 'text-destructive')}
    >
      {notice.text}
    </Text>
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
        <Text>Quitar meta</Text>
      </Button>
      {confirming ? (
        <RemoveGoalDialog
          goalId={goalId}
          month={longMonth}
          onCancel={() => setConfirming(false)}
          onRemoved={onRemoved}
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
  const [notice, setNotice] = useState<Notice | null>(null);
  const [saving, setSaving] = useState(false);
  // Bandera síncrona: dos toques muy rápidos pueden entrar antes de que se repinte el botón
  const inFlight = useRef(false);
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

  // Otra pestaña o dispositivo ya creó la meta del mes: se muestra la que está guardada
  async function showSaved() {
    try {
      const existing = await getMonthGoal(month);
      // Si ya no está (la quitaron justo después), se conserva lo escrito y el siguiente guardado crea
      if (existing) showGoal(existing);
      setNotice({ text: 'Ya tienes una meta para este mes. Te mostramos la que está guardada.' });
    } catch (e) {
      if (!isApiStatus(e, 401)) setNotice({ text: GENERAL_ERROR });
    }
  }

  async function explainFailure(e: unknown) {
    // Un 401 ya cerró la sesión y la app vuelve al login; aquí solo se explican los demás fallos
    if (isApiStatus(e, 401)) return;
    if (isKeyReused(e)) attempt.current = null;
    // La meta sigue en proceso: no se recarga ni se reemplaza lo escrito
    if (hasCode(e, 'IDEMPOTENCY_IN_PROGRESS')) return setNotice({ text: inProgressText('meta') });
    if (goalId && isResourceGone(e)) {
      // La meta la quitaron en otro lado: lo escrito se conserva y el siguiente guardado crea una nueva
      setGoalId(null);
      onGoalChanged();
      return setNotice({
        text: isCase(e, 404, 'GOAL_NOT_FOUND')
          ? 'Esta meta ya no existe. Vuelve a guardarla para crearla de nuevo.'
          : changeErrorMessage(e, GENERAL_ERROR),
      });
    }
    if (!goalId && isCase(e, 409, 'GOAL_ALREADY_EXISTS')) {
      onGoalChanged();
      return showSaved();
    }
    setNotice({ text: changeErrorMessage(e, GENERAL_ERROR) });
  }

  async function save() {
    if (inFlight.current) return;
    const parsedValue = parseValue(type, values[type]);
    if ('error' in parsedValue) return setNotice({ text: parsedValue.error });
    inFlight.current = true;
    setNotice(null);
    setSaving(true);
    try {
      showGoal(await submit(parsedValue.value));
      setNotice({ text: 'Meta guardada.', success: true });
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
    setNotice({ text: 'Meta quitada.', success: true });
    onGoalChanged();
  }

  return (
    <>
      <TypeSelector type={type} onSelect={(next) => change(() => setType(next))} />

      <View>
        <Text variant="muted" className="mb-1 text-xs font-semibold">
          Meta mensual
        </Text>
        {type === 'FIXED_AMOUNT' ? (
          <AmountField
            value={values.FIXED_AMOUNT}
            onChange={(digits) => change(() => setValues((v) => ({ ...v, FIXED_AMOUNT: digits })))}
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
        {`Esta meta es para ${longMonth}. Cada mes puedes fijar la tuya.`}
      </Text>

      <GoalNotice notice={notice} />

      <Button
        className="h-[50px] w-full"
        disabled={saving}
        onPress={() => {
          void save();
        }}
      >
        {saving ? <ActivityIndicator /> : <Text className="font-semibold">Guardar meta</Text>}
      </Button>

      {goalId ? <RemoveGoal goalId={goalId} longMonth={longMonth} onRemoved={onRemoved} /> : null}
    </>
  );
}
