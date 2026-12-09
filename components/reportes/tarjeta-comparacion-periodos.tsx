import { pesos } from '@/components/graficas/use-tema-grafica';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { PeriodoComparacion, TipoComparacion } from '@/lib/api/reportes';
import { mesActual, mesEnLetras, nombreDelMes, restarMeses } from '@/lib/utilidades/fechas';
import { useReporteComparacion } from '@/lib/hooks/use-reporte-comparacion';
import { cn } from '@/lib/utilidades/utils';
import { useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

type Props = {
  /** Mes final (YYYY-MM); sin él, el mes actual del dispositivo. */
  mes?: string;
};

const TIPOS: { valor: TipoComparacion; nombre: string }[] = [
  { valor: 'balance', nombre: 'Balance' },
  { valor: 'ingresos-egresos', nombre: 'Ingresos y egresos' },
  { valor: 'categoria', nombre: 'Por categoría' },
];

/** "2026-06" → "Junio 2026" */
const nombreDelPeriodo = (periodo: string) => {
  const texto = mesEnLetras(periodo);
  return `${texto[0].toUpperCase()}${texto.slice(1)}`;
};

/** Una fila de solo lectura: un solo elemento para el lector de pantalla. */
function Fila({ etiqueta, children }: { etiqueta: string; children: React.ReactNode }) {
  return (
    <View accessible accessibilityLabel={etiqueta} className="min-h-14 justify-center gap-1">
      {children}
    </View>
  );
}

const Monto = ({ nombre, valor }: { nombre?: string; valor: number }) => (
  <View className="flex-row items-center justify-between gap-2">
    {nombre ? <Text variant="muted">{nombre}</Text> : null}
    <Text>{pesos(valor)}</Text>
  </View>
);

/** Un mes con su total; al tocarlo se despliegan sus categorías (cada mes se abre por separado). */
function FilaPorCategoria({ p }: { p: PeriodoComparacion }) {
  const [abierto, setAbierto] = useState(false);
  const mes = nombreDelPeriodo(p.periodo);
  const categorias = p.categorias ?? [];

  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${mes}, total ${pesos(p.total ?? 0)}`}
        accessibilityState={{ expanded: abierto }}
        onPress={() => setAbierto((a) => !a)}
        className="min-h-14 flex-row items-center justify-between gap-2"
      >
        <Text className="font-semibold">{mes}</Text>
        <Text>{pesos(p.total ?? 0)}</Text>
        <Text variant="muted">{abierto ? '▴' : '▾'}</Text>
      </Pressable>
      {abierto ? (
        categorias.length === 0 ? (
          <Text variant="muted" className="pb-2">
            Sin gastos este mes.
          </Text>
        ) : (
          categorias.map((c, i) => (
            <View
              key={c.categoriaId ?? `sin-categoria-${i}`}
              accessible
              accessibilityLabel={`${c.nombre}, ${pesos(c.total)}`}
              className="min-h-11 flex-row items-center justify-between gap-2 pl-4"
            >
              <Text numberOfLines={1} className="flex-1">
                {c.nombre}
              </Text>
              <Text>{pesos(c.total)}</Text>
            </View>
          ))
        )
      ) : null}
    </View>
  );
}

function FilaDelMes({ tipo, p }: { tipo: TipoComparacion; p: PeriodoComparacion }) {
  const mes = nombreDelPeriodo(p.periodo);
  if (tipo === 'categoria') return <FilaPorCategoria p={p} />;
  if (tipo === 'ingresos-egresos') {
    const ingresos = p.ingresos ?? 0;
    const egresos = p.egresos ?? 0;
    return (
      <Fila etiqueta={`${mes}, ingresos ${pesos(ingresos)}, egresos ${pesos(egresos)}`}>
        <Text className="font-semibold">{mes}</Text>
        <Monto nombre="Ingresos" valor={ingresos} />
        <Monto nombre="Egresos" valor={egresos} />
      </Fila>
    );
  }
  const balance = p.balance ?? 0;
  return (
    <Fila etiqueta={`${mes}, balance ${pesos(balance)}`}>
      <View className="flex-row items-center justify-between gap-2">
        <Text className="font-semibold">{mes}</Text>
        <Text>{pesos(balance)}</Text>
      </View>
    </Fila>
  );
}

/** Tarjeta "Comparar meses" (RF-15 y RF-16): los últimos 6 meses con movimientos, por balance, ingresos y egresos o categoría. */
export function TarjetaComparacionPeriodos({ mes }: Props) {
  const hasta = mes ?? mesActual();
  const desde = restarMeses(hasta, 5);
  const [tipo, setTipo] = useState<TipoComparacion>('balance');
  const { reporte, cargando, error, reintentar } = useReporteComparacion(tipo, { desde, hasta });

  return (
    <View className="gap-3 rounded-xl border border-border bg-card p-4">
      <Text variant="large">Comparar meses</Text>
      <Text variant="muted">
        Últimos 6 meses hasta {nombreDelMes(Number(hasta.slice(5, 7)) - 1)}
      </Text>
      <View
        accessibilityRole="tablist"
        accessibilityLabel="Tipo de comparación"
        className="flex-row gap-2"
      >
        {TIPOS.map(({ valor, nombre }) => (
          <Pressable
            key={valor}
            accessibilityRole="tab"
            accessibilityLabel={nombre}
            accessibilityState={{ selected: tipo === valor }}
            onPress={() => setTipo(valor)}
            className={cn(
              'min-h-11 flex-1 items-center justify-center rounded-lg border border-input px-1',
              tipo === valor && 'border-primary bg-primary',
            )}
          >
            <Text
              className={cn(
                'text-center text-sm font-semibold',
                tipo === valor && 'text-primary-foreground',
              )}
            >
              {nombre}
            </Text>
          </Pressable>
        ))}
      </View>
      {cargando ? (
        <View className="items-center justify-center py-6">
          <ActivityIndicator accessibilityLabel="Cargando comparación de meses" />
        </View>
      ) : error ? (
        <View className="items-center justify-center gap-4 py-6">
          <Text variant="muted" role="alert" className="text-center">
            {error}
          </Text>
          <Button variant="outline" onPress={reintentar}>
            <Text>Reintentar</Text>
          </Button>
        </View>
      ) : reporte && reporte.periodos.length === 0 ? (
        <Text variant="muted" className="py-6 text-center">
          No hay movimientos en estos meses.
        </Text>
      ) : reporte ? (
        reporte.periodos.map((p) => <FilaDelMes key={p.periodo} tipo={tipo} p={p} />)
      ) : null}
    </View>
  );
}
