import { Input } from '@/components/ui/input';
import { useLocked } from '@/components/ui/lock';
import { t } from '@/lib/domain/texts';
import { formatCents, digitsOnly } from '@/lib/utils/money';
import { cn } from '@/lib/utils/utils';
import { useId, useRef, useState } from 'react';
import { StyleSheet, Text, View, type TextInputProps } from 'react-native';

// Tope del backend: 999.999.999.999 pesos, contado en centavos
const MAX_CENTS = 999_999_999_999_00;

type Props = {
  /** Monto en pesos ("45000", "1500.75"); vacío si no hay nada escrito. */
  value: string;
  onChange: (value: string) => void;
  className?: string;
  style?: TextInputProps['style'];
  autoFocus?: boolean;
  editable?: boolean;
  /** Lo que anuncia el lector de pantalla; por defecto, el monto en pesos. */
  label?: string;
  /** La ayuda cuando está vacío; en un monto opcional va en blanco para no parecer un cero. */
  placeholder?: string;
};

/** La tecla en el navegador; el teléfono solo informa `key`. */
type WebKey = { key: string; ctrlKey?: boolean; metaKey?: boolean };

/** Lo que guarda el campo nativo (solo las cifras, en centavos) y lo que pasa al teclear, borrar o pegar. */
function useCents(value: string, onChange: (value: string) => void) {
  // Un objeto nuevo en cada aviso de selección: así se vuelve a dibujar y el cursor regresa al final
  const [selected, setSelected] = useState({ all: false });
  const askedAll = useRef(false);
  const pasting = useRef(false);
  // Sale del mismo texto que se dibuja, para que no difieran en el redondeo
  const typed = value === '' ? '' : String(Number(digitsOnly(formatCents(Number(value)))));

  /** Las cifras que deja el cambio. Lo pegado llega detrás de lo que ya había, y lo reemplaza. */
  const digitsFrom = (text: string) => {
    const appended = pasting.current && !selected.all && text.startsWith(typed);
    return digitsOnly(appended ? text.slice(typed.length) : text);
  };

  const type = (text: string) => {
    setSelected({ all: false });
    const digits = digitsFrom(text);
    const cents = Number(digits);
    // No entran la cifra que haría pasar del tope ni lo pegado sin cifras
    if (cents > MAX_CENTS || (pasting.current && digits === '')) return;
    // Teclear ceros sobre un cero guardado no lo borra; borrar uno sí lo vacía
    const zero = value === '0' && digits !== '' ? '0' : '';
    onChange(cents > 0 ? String(cents / 100) : zero);
  };

  return {
    value: typed,
    // Llega antes que `onChangeText`. Solo el navegador dice si el cambio viene de pegar
    onChange: ({ nativeEvent }) => {
      pasting.current = (nativeEvent as { inputType?: string }).inputType === 'insertFromPaste';
    },
    onChangeText: type,
    // El cursor vuelve siempre al final para que las cifras entren por la derecha. Solo Ctrl+A o Cmd+A dejan
    // seleccionar todo para reemplazar el valor: el navegador también lo selecciona con Tab o un doble clic
    selection: selected.all ? undefined : { start: typed.length, end: typed.length },
    onKeyPress: ({ nativeEvent }) => {
      const { key, ctrlKey, metaKey } = nativeEvent as WebKey;
      askedAll.current = !selected.all && !!(ctrlKey || metaKey) && key.toLowerCase() === 'a';
    },
    onSelectionChange: ({ nativeEvent: { selection } }) => {
      const whole = typed !== '' && selection.start === 0 && selection.end === typed.length;
      setSelected({ all: whole && askedAll.current });
      if (whole) askedAll.current = false;
    },
    onBlur: () => {
      askedAll.current = false;
      setSelected({ all: false });
    },
  } satisfies TextInputProps;
}

const hasBox = (className: string) => className.split(' ').includes('border');

type DrawnProps = {
  id: string;
  shown: string;
  className: string;
  style: Props['style'];
  focused: boolean;
  disabled: boolean;
};

/** El monto con formato, encima del campo; no recibe toques ni lo lee aparte el lector de pantalla. */
function DrawnAmount({ id, shown, className, style, focused, disabled }: DrawnProps) {
  // Las clases de letra van al texto; las de la caja, a las dos capas para que coincidan
  const textClasses = className.split(' ').filter((c) => /^(text|font)-/.test(c));
  return (
    <View
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className={cn(
        className,
        'absolute inset-0 my-0 mt-0 justify-center border-transparent bg-transparent',
        // Sin caja, en la web el foco se marca con una línea debajo; en el teléfono basta el teclado abierto
        !hasBox(className) && ['web:border-b-2', focused && 'web:border-foreground'],
        disabled && 'opacity-50',
      )}
      style={{ pointerEvents: 'none' }}
    >
      <Text
        id={id}
        numberOfLines={1}
        // Con la letra del sistema grande se encoge en vez de cortarse
        adjustsFontSizeToFit
        className={cn('text-foreground', textClasses)}
        style={StyleSheet.flatten(style)}
      >
        {shown}
      </Text>
    </View>
  );
}

/**
 * Campo de monto en pesos: muestra "$ 45.000,00" y cada cifra entra por la derecha como centavo; el punto y la coma
 * no cuentan. Un valor que llega como "0" (un cero guardado) se muestra como "$ 0,00"; vacío muestra la ayuda.
 * El campo nativo guarda solo las cifras, sin verse, y el monto se dibuja encima: como no se reescribe lo tecleado,
 * el valor no parpadea.
 */
export function AmountField({
  value,
  onChange,
  className = '',
  style,
  autoFocus,
  editable = true,
  label = t('amountInPesos'),
  placeholder = '$ 0,00',
}: Props) {
  const cents = useCents(value, onChange);
  const [focused, setFocused] = useState(false);
  const amountId = useId();
  const disabled = useLocked() || !editable;
  const shown = value === '' ? '' : `$ ${formatCents(Number(value))}`;

  return (
    <View className="w-full">
      <Input
        {...cents}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          cents.onBlur();
          setFocused(false);
        }}
        placeholder={placeholder}
        keyboardType="number-pad"
        inputMode="numeric"
        autoFocus={autoFocus}
        editable={editable}
        accessibilityLabel={label}
        accessibilityValue={{ text: shown }}
        // En la web el lector ignora `accessibilityValue` en un campo de texto: el monto va como descripción
        // (en el teléfono no hace nada; los tipos de React Native no la conocen)
        {...{ 'aria-describedby': amountId }}
        caretHidden
        contextMenuHidden
        className={cn(
          // Al seleccionar todo, el navegador pintaría las cifras con el color de la selección
          'outline-none web:selection:text-transparent',
          className,
          focused && hasBox(className) && 'border-foreground',
          disabled && 'opacity-50',
        )}
        style={[style, { color: 'transparent' }]}
      />
      <DrawnAmount
        id={amountId}
        shown={shown}
        className={className}
        style={style}
        focused={focused}
        disabled={disabled}
      />
    </View>
  );
}
