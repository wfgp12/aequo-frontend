import { Text } from '@/components/ui/text';
import type { DeudaConCifras } from '@/lib/api/deudas';
import { pesos, saldoDe } from '@/lib/dominio/deudas';
import { fechaCorta } from '@/lib/utilidades/fechas';
import { Pressable, View } from 'react-native';

/** El saldo y, debajo, lo prestado, los intereses y lo abonado, tal como los calculó el backend. */
export function ResumenDeDeuda({ deuda }: { deuda: DeudaConCifras }) {
  const saldo = saldoDe(deuda.saldo);
  const titulo = saldo.favor ? 'Saldo a tu favor' : 'Saldo pendiente';
  const cifras = [
    ['Prestado', deuda.prestado],
    ['Intereses', deuda.intereses],
    ['Abonado', deuda.abonado],
  ] as const;

  return (
    <View className="gap-3 rounded-xl border border-border bg-card p-4">
      <View accessible accessibilityLabel={`${titulo}, ${saldo.pesos}`}>
        <Text variant="muted">{titulo}</Text>
        <Text className="text-3xl font-bold">{saldo.pesos}</Text>
      </View>
      {cifras.map(([etiqueta, valor]) => (
        <View
          key={etiqueta}
          accessible
          accessibilityLabel={`${etiqueta}, ${pesos(valor)}`}
          className="flex-row items-center justify-between"
        >
          <Text variant="muted">{etiqueta}</Text>
          <Text className="font-semibold">{pesos(valor)}</Text>
        </View>
      ))}
    </View>
  );
}

type FilaProps = {
  descripcion: string;
  monto: number;
  /** YYYY-MM-DD */
  fecha: string;
  /** "préstamo" o "abono": el botón se anuncia "Eliminar el abono de $ 50.000, 20 de octubre de 2026". */
  cosa: string;
  onEliminar: () => void;
};

/** Una fila del detalle (un monto prestado o un abono): qué es, cuándo, cuánto y su botón de eliminar. */
export function FilaDeDeuda({ descripcion, monto, fecha, cosa, onEliminar }: FilaProps) {
  const cuando = fechaCorta(fecha);
  return (
    <View className="min-h-14 flex-row items-center gap-3 rounded-xl border border-border bg-card px-4 py-2">
      <View
        accessible
        accessibilityLabel={`${descripcion}, ${cuando}, ${pesos(monto)}`}
        className="flex-1"
      >
        <View className="flex-row items-center justify-between gap-2">
          <Text className="flex-1 font-semibold">{descripcion}</Text>
          <Text className="font-semibold">{pesos(monto)}</Text>
        </View>
        <Text variant="muted">{cuando}</Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Eliminar el ${cosa} de ${pesos(monto)}, ${cuando}`}
        onPress={onEliminar}
        hitSlop={8}
        className="min-h-11 justify-center"
      >
        <Text className="text-sm font-semibold text-destructive">Eliminar</Text>
      </Pressable>
    </View>
  );
}
