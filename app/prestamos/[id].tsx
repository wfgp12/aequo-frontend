import { DialogoEliminar } from '@/components/tarjetas/dialogo-eliminar';
import { PantallaDeLista } from '@/components/tarjetas/pantalla-de-lista';
import { Text } from '@/components/ui/text';
import { eliminarPrestamo, type Prestamo } from '@/lib/api/deudas';
import { mensajeAlEliminarPrestamo, textoDeInteres } from '@/lib/deudas';
import { formatearPesos } from '@/lib/dinero';
import { fechaCorta } from '@/lib/fechas';
import { useDeudas } from '@/lib/use-deudas';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

const pesos = (valor: number) => `$ ${formatearPesos(valor)}`;

function FilaPrestamo({ prestamo, onEliminar }: { prestamo: Prestamo; onEliminar: () => void }) {
  const fecha = fechaCorta(prestamo.fecha);
  return (
    <View className="min-h-14 flex-row items-center gap-3 rounded-xl border border-border bg-card px-4 py-2">
      <View
        accessible
        accessibilityLabel={`${prestamo.descripcion}, ${fecha}, ${pesos(prestamo.monto)}`}
        className="flex-1"
      >
        <View className="flex-row items-center justify-between gap-2">
          <Text className="flex-1 font-semibold">{prestamo.descripcion}</Text>
          <Text className="font-semibold">{pesos(prestamo.monto)}</Text>
        </View>
        <Text variant="muted">{fecha}</Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Eliminar el préstamo de ${pesos(prestamo.monto)}, ${fecha}`}
        onPress={onEliminar}
        hitSlop={8}
        className="min-h-11 justify-center"
      >
        <Text className="text-sm font-semibold text-destructive">Eliminar</Text>
      </Pressable>
    </View>
  );
}

/**
 * Detalle de una deuda (wireframe "Detalle sin interés" de Figma, sin saldo ni abonos): sus condiciones y cada monto
 * prestado, sin sumarlos. No hay consulta de una sola deuda: se busca en la lista. El nombre llega en la ruta.
 */
export default function DetalleDePrestamo() {
  const router = useRouter();
  const { id, nombre } = useLocalSearchParams<{ id: string; nombre?: string }>();
  const { cargando, items, fallo, recargar } = useDeudas();
  const [porEliminar, setPorEliminar] = useState<Prestamo | null>(null);
  const deuda = items.find((d) => d.id === id);
  const esElUnico = deuda?.prestamos.length === 1;

  function alEliminar() {
    setPorEliminar(null);
    if (!esElUnico) recargar();
    // Sin montos la deuda deja de existir: no hay nada más que ver aquí
    else if (router.canGoBack()) router.back();
    else router.replace('/prestamos');
  }

  return (
    <PantallaDeLista
      titulo={nombre || deuda?.acreedor || 'Préstamo'}
      etiquetaDeCarga="Cargando el préstamo"
      cargando={cargando}
      fallo={fallo}
      onReintentar={recargar}
      hoja={
        deuda && porEliminar ? (
          <DialogoEliminar
            titulo="¿Eliminar este préstamo?"
            detalle={`Se quitará el préstamo de ${pesos(porEliminar.monto)} (${fechaCorta(porEliminar.fecha)}) y su movimiento. Esta acción no se puede deshacer.${
              esElUnico ? ` Es el único, así que ${deuda.acreedor} saldrá de tus préstamos.` : ''
            }`}
            eliminar={() => eliminarPrestamo(deuda.id, porEliminar.id)}
            mensajeDeError={mensajeAlEliminarPrestamo}
            onCancelar={() => setPorEliminar(null)}
            onEliminado={alEliminar}
          />
        ) : null
      }
    >
      {deuda ? (
        <>
          <Text variant="muted">
            {`${textoDeInteres(deuda.tipoInteres, deuda.valorInteres)}${deuda.saldada ? ' · Pagada' : ''}`}
          </Text>
          <Text variant="muted" className="mt-2 text-xs font-semibold">
            LO QUE TE HAN PRESTADO
          </Text>
          {deuda.prestamos.map((prestamo) => (
            <FilaPrestamo
              key={prestamo.id}
              prestamo={prestamo}
              onEliminar={() => setPorEliminar(prestamo)}
            />
          ))}
        </>
      ) : (
        <Text variant="muted" className="py-4 text-center">
          Este préstamo ya no existe.
        </Text>
      )}
    </PantallaDeLista>
  );
}
