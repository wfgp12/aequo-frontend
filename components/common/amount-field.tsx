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
};

/** Campo de monto en pesos: muestra "$ 45.000" y guarda solo los dígitos (sin ceros a la izquierda, con tope). */
export function AmountField({ value, onChange, className, autoFocus, editable = true }: Props) {
  const amount = Number(value);

  return (
    <TextInput
      value={amount > 0 ? `$ ${formatPesos(amount)}` : ''}
      onChangeText={(t) => onChange(digitsOnly(t).replace(/^0+/, '').slice(0, MAX_DIGITS))}
      placeholder="$ 0"
      placeholderTextColor="#757B81"
      keyboardType="number-pad"
      inputMode="numeric"
      autoFocus={autoFocus}
      editable={editable}
      accessibilityLabel={t('amountInPesos')}
      className={cn('text-foreground outline-none', className)}
    />
  );
}
