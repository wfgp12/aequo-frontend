import {
  BotonAgregar,
  FilaDeLista,
  PantallaDeLista,
} from '@/components/tarjetas/pantalla-de-lista';
import { Text } from '@/components/ui/text';
import { pesos, resumenDeDeuda, saldoDe } from '@/lib/dominio/deudas';
import { useResumenDeDeudas } from '@/lib/hooks/use-deudas';
import { useRouter } from 'expo-router';
import { View } from 'react-native';

/**
 * "Mis préstamos" (wireframe de Figma): lo que se debe en total, una fila por deuda con su saldo, en el orden del
 * backend, y el acceso a registrar un préstamo. El total y los saldos vienen calculados: aquí solo se muestran.
 */
export default function MisPrestamos() {
  const router = useRouter();
  // Al volver del registro o de un detalle la lista se pide de nuevo
  const { cargando, dato, fallo, recargar } = useResumenDeDeudas();
  const items = dato?.items ?? [];

  return (
    <PantallaDeLista
      titulo="Mis préstamos"
      etiquetaDeCarga="Cargando tus préstamos"
      cargando={cargando}
      fallo={fallo}
      onReintentar={recargar}
    >
      {dato && items.length > 0 ? (
        <View
          accessible
          accessibilityLabel={`Debes en total, ${pesos(dato.totalAdeudado)}`}
          className="rounded-xl border border-border bg-card p-4"
        >
          <Text variant="muted">Debes en total</Text>
          <Text className="text-3xl font-bold">{pesos(dato.totalAdeudado)}</Text>
        </View>
      ) : null}
      {items.length === 0 ? (
        <Text variant="muted" className="py-4 text-center">
          Todavía no tienes préstamos. Registra el primero cuando alguien te preste dinero.
        </Text>
      ) : (
        items.map((deuda) => {
          const saldo = saldoDe(deuda.saldo);
          return (
            <FilaDeLista
              key={deuda.id}
              titulo={deuda.acreedor}
              detalle={resumenDeDeuda(deuda)}
              derecha={saldo.favor ? `A tu favor ${saldo.pesos}` : saldo.pesos}
              etiquetaDerecha={`${saldo.favor ? 'Saldo a tu favor' : 'Saldo'} ${saldo.pesos}`}
              onPress={() =>
                router.push({
                  pathname: '/prestamos/[id]',
                  params: { id: deuda.id, nombre: deuda.acreedor },
                })
              }
            />
          );
        })
      )}
      <BotonAgregar
        texto="+ Registrar préstamo"
        onPress={() => router.push('/registrar-prestamo')}
      />
      {items.length > 0 ? (
        <Text variant="muted" className="text-xs">
          El dinero que te prestan cuenta como dinero recibido, no como ingreso propio.
        </Text>
      ) : null}
    </PantallaDeLista>
  );
}
