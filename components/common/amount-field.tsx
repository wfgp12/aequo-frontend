import { t } from '@/lib/domain/texts';
import { formatPesos, digitsOnly } from '@/lib/utils/money';
import { cn } from '@/lib/utils/utils';
import { TextInput } from 'react-native';

// Tope del backend: 999.999.999.999 pesos (12 dígitos)
const MAX_DIGITS = 12;

type Props = {
  /** Monto en pesos, solo dígitos. */
  value: string;
  onChange: (digits: string) => void;
  className?: string;
  autoFocus?: boolean;
  editable?: boolean;
  /** Lo que anuncia el lector de pantalla; por defecto, el monto en pesos. */
  label?: string;
};

/**
 * Campo de monto en pesos: muestra "$ 45.000" y guarda solo los dígitos (sin ceros a la izquierda, con tope). Un
 * valor que llega como "0" (un cero guardado) se muestra como "$ 0"; vacío muestra la ayuda.
 */
export function AmountField({
  value,
  onChange,
  className,
  autoFocus,
  editable = true,
  label = t('amountInPesos'),
}: Props) {
  return (
    <TextInput
      value={value === '' ? '' : `$ ${formatPesos(Number(value))}`}
      onChangeText={(t) => onChange(digitsOnly(t).replace(/^0+/, '').slice(0, MAX_DIGITS))}
      placeholder="$ 0"
      placeholderTextColor="#757B81"
      keyboardType="number-pad"
      inputMode="numeric"
      autoFocus={autoFocus}
      editable={editable}
      accessibilityLabel={label}
      className={cn('text-foreground outline-none', className)}
    />
  );
}
