import {
  BotonAgregar,
  FilaDeLista,
  PantallaDeLista,
} from '@/components/tarjetas/pantalla-de-lista';
import { Text } from '@/components/ui/text';
import { resumenDeDeuda } from '@/lib/deudas';
import { useDeudas } from '@/lib/use-deudas';
import { useRouter } from 'expo-router';

/**
 * "Mis préstamos" (wireframe de Figma, sin saldos ni totales, que la API todavía no entrega): una fila por deuda,
 * en el orden del backend, y el acceso a registrar un préstamo.
 */
export default function MisPrestamos() {
  const router = useRouter();
  // Al volver del registro o de un detalle la lista se pide de nuevo
  const { cargando, items, fallo, recargar } = useDeudas(true);

  return (
    <PantallaDeLista
      titulo="Mis préstamos"
      etiquetaDeCarga="Cargando tus préstamos"
      cargando={cargando}
      fallo={fallo}
      onReintentar={recargar}
    >
      {items.length === 0 ? (
        <Text variant="muted" className="py-4 text-center">
          Todavía no tienes préstamos. Registra el primero cuando alguien te preste dinero.
        </Text>
      ) : (
        items.map((deuda) => (
          <FilaDeLista
            key={deuda.id}
            titulo={deuda.acreedor}
            detalle={resumenDeDeuda(deuda)}
            onPress={() =>
              router.push({
                pathname: '/prestamos/[id]',
                params: { id: deuda.id, nombre: deuda.acreedor },
              })
            }
          />
        ))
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
