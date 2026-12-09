import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utilidades/utils';
import { TextInput, View } from 'react-native';

/** Deja solo dígitos y un separador decimal (coma o punto, se muestra siempre coma) con hasta 2 decimales. */
export function normalizarPorcentaje(texto: string) {
  const [entero, ...resto] = texto
    .replace(/\./g, ',')
    .replace(/[^\d,]/g, '')
    .split(',');
  return resto.length ? `${entero},${resto.join('').slice(0, 2)}` : entero;
}

type Props = {
  /** Porcentaje como texto, con coma decimal ("12,5"). */
  valor: string;
  onCambiar: (texto: string) => void;
  className?: string;
  /** Lo que anuncia el lector de pantalla y lo que se lee junto al campo, si no es el porcentaje de los ingresos. */
  etiqueta?: string;
  sufijo?: string;
};

/** Campo de porcentaje, por defecto de los ingresos: "12,5 % de tus ingresos". Solo guarda texto; el número lo arma quien lo envía. */
export function CampoPorcentaje({
  valor,
  onCambiar,
  className,
  etiqueta = 'Porcentaje de tus ingresos',
  sufijo = '% de tus ingresos',
}: Props) {
  return (
    <View className={cn('flex-row items-center gap-2', className)}>
      <TextInput
        value={valor}
        onChangeText={(t) => onCambiar(normalizarPorcentaje(t))}
        placeholder="0"
        placeholderTextColor="#757B81"
        keyboardType="decimal-pad"
        accessibilityLabel={etiqueta}
        className="flex-1 text-foreground outline-none"
      />
      <Text variant="muted">{sufijo}</Text>
    </View>
  );
}
