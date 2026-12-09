import { FilaDeDeuda, ResumenDeDeuda } from '@/components/prestamos/detalle-de-deuda';
import { HojaAbono } from '@/components/prestamos/hoja-abono';
import { DialogoEliminar } from '@/components/tarjetas/dialogo-eliminar';
import { PantallaDeLista } from '@/components/tarjetas/pantalla-de-lista';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import {
  eliminarAbono,
  eliminarPrestamo,
  type Abono,
  type DeudaConPrestamos,
  type Prestamo,
} from '@/lib/api/deudas';
import {
  mensajeAlEliminarAbono,
  mensajeAlEliminarPrestamo,
  pesos,
  textoDeInteres,
  YA_NO_EXISTE,
  YA_PAGADA,
} from '@/lib/dominio/deudas';
import { fechaCorta } from '@/lib/utilidades/fechas';
import { useDetalleDeuda } from '@/lib/hooks/use-detalle-deuda';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

/** Lo que hay abierto sobre el detalle: la hoja de abonar o el diálogo de eliminar un préstamo o un abono. */
type Abierto =
  { tipo: 'abonar' } | { tipo: 'prestamo'; prestamo: Prestamo } | { tipo: 'abono'; abono: Abono };

const SECCION = 'mt-2 text-xs font-semibold';

type ContenidoProps = {
  deuda: DeudaConPrestamos;
  abonos: Abono[];
  abrir: (abierto: Abierto) => void;
};

/** Lo que se ve de una deuda ya cargada: condiciones, resumen, abonar, historial y montos prestados. */
function ContenidoDeDeuda({ deuda, abonos, abrir }: ContenidoProps) {
  return (
    <>
      <Text variant="muted">
        {`${textoDeInteres(deuda.tipoInteres, deuda.valorInteres)}${deuda.saldada ? ' · Pagada' : ''}`}
      </Text>
      <ResumenDeDeuda deuda={deuda} />
      {deuda.saldada ? (
        <Text variant="muted" className="text-center">
          {YA_PAGADA}
        </Text>
      ) : (
        <Button className="h-[50px] w-full" onPress={() => abrir({ tipo: 'abonar' })}>
          <Text className="font-semibold">Registrar abono</Text>
        </Button>
      )}

      <Text variant="muted" className={SECCION}>
        HISTORIAL DE ABONOS
      </Text>
      {abonos.length === 0 ? (
        <Text variant="muted">Todavía no has registrado abonos.</Text>
      ) : (
        abonos.map((abono) => (
          <FilaDeDeuda
            key={abono.id}
            {...abono}
            cosa="abono"
            onEliminar={() => abrir({ tipo: 'abono', abono })}
          />
        ))
      )}

      <Text variant="muted" className={SECCION}>
        LO QUE TE HAN PRESTADO
      </Text>
      {deuda.prestamos.map((prestamo) => (
        <FilaDeDeuda
          key={prestamo.id}
          {...prestamo}
          cosa="préstamo"
          onEliminar={() => abrir({ tipo: 'prestamo', prestamo })}
        />
      ))}
    </>
  );
}

/**
 * Detalle de una deuda (wireframes "Detalle" y "Detalle sin interés" de Figma): sus condiciones, el resumen con el
 * saldo, el botón de abonar, el historial de abonos y cada monto prestado, todo tal como lo calculó el backend. No hay
 * consulta de una sola deuda: se busca en la lista, y se pide junto con sus abonos. El nombre llega en la ruta.
 */
export default function DetalleDePrestamo() {
  const router = useRouter();
  const { id, nombre } = useLocalSearchParams<{ id: string; nombre?: string }>();
  const { cargando, dato, fallo, recargar } = useDetalleDeuda(id);
  const [abierto, setAbierto] = useState<Abierto | null>(null);
  const deuda = dato?.deuda;
  const cerrar = () => setAbierto(null);

  function alEliminarPrestamo() {
    cerrar();
    if (deuda?.prestamos.length !== 1) recargar();
    // Sin montos la deuda deja de existir: no hay nada más que ver aquí
    else if (router.canGoBack()) router.back();
    else router.replace('/prestamos');
  }

  function dialogo() {
    if (!deuda || !abierto || abierto.tipo === 'abonar') return null;
    if (abierto.tipo === 'abono') {
      const { abono } = abierto;
      return (
        <DialogoEliminar
          titulo="¿Eliminar este abono?"
          detalle={`Se quitará el abono de ${pesos(abono.monto)} (${fechaCorta(abono.fecha)}) y su movimiento. El saldo de la deuda volverá a subir. Esta acción no se puede deshacer.`}
          eliminar={() => eliminarAbono(deuda.id, abono.id)}
          mensajeDeError={mensajeAlEliminarAbono}
          onCancelar={cerrar}
          onEliminado={() => {
            cerrar();
            recargar();
          }}
        />
      );
    }
    const { prestamo } = abierto;
    return (
      <DialogoEliminar
        titulo="¿Eliminar este préstamo?"
        detalle={`Se quitará el préstamo de ${pesos(prestamo.monto)} (${fechaCorta(prestamo.fecha)}) y su movimiento. Esta acción no se puede deshacer.${
          deuda.prestamos.length === 1
            ? ` Es el único, así que ${deuda.acreedor} saldrá de tus préstamos.`
            : ''
        }`}
        eliminar={() => eliminarPrestamo(deuda.id, prestamo.id)}
        mensajeDeError={mensajeAlEliminarPrestamo}
        onCancelar={cerrar}
        onEliminado={alEliminarPrestamo}
      />
    );
  }

  return (
    <PantallaDeLista
      titulo={nombre || deuda?.acreedor || 'Préstamo'}
      etiquetaDeCarga="Cargando el préstamo"
      cargando={cargando}
      fallo={fallo}
      onReintentar={recargar}
      hoja={
        deuda && abierto?.tipo === 'abonar' ? (
          <HojaAbono deuda={deuda} onCerrar={cerrar} onCambio={recargar} />
        ) : (
          dialogo()
        )
      }
    >
      {deuda && dato ? (
        <ContenidoDeDeuda deuda={deuda} abonos={dato.abonos} abrir={setAbierto} />
      ) : (
        <Text variant="muted" className="py-4 text-center">
          {YA_NO_EXISTE}
        </Text>
      )}
    </PantallaDeLista>
  );
}
