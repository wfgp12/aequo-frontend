import { Confirmacion } from '@/components/registro/confirmacion';
import { EncabezadoRegistro } from '@/components/registro/encabezado';
import { PasoDescripcion } from '@/components/registro/paso-descripcion';
import { PasoFecha } from '@/components/registro/paso-fecha';
import { PasoInteres } from '@/components/registro/paso-interes';
import { PasoPrestamista } from '@/components/registro/paso-prestamista';
import { PasoValor } from '@/components/registro/paso-valor';
import { registrarPrestamo, type PrestamoRegistrado } from '@/lib/api/deudas';
import {
  condicionesDe,
  datosDelPrestamo,
  mensajeAlGuardarPrestamo,
  type EleccionDePrestamo,
} from '@/lib/dominio/deudas';
import { formatearPesos } from '@/lib/utilidades/dinero';
import { hoy } from '@/lib/utilidades/fechas';
import { ACLARACION_DINERO_RECIBIDO } from '@/lib/dominio/tarjetas';
import { useGuardarRegistro } from '@/lib/hooks/use-guardar-registro';
import { useState, type ReactNode } from 'react';

type Paso = 'valor' | 'quien' | 'interes' | 'fecha' | 'nota';

const ORDEN: Paso[] = ['valor', 'quien', 'interes', 'fecha', 'nota'];

/**
 * Préstamo recibido, paso a paso: valor, quién prestó, interés, fecha, nota y resumen. Sin categoría ni método de
 * pago: el dinero entra como dinero recibido (ADR-014). Si ya se le debe a esa persona, el interés no se pregunta.
 */
export function FlujoPrestamo({ onCerrar }: { onCerrar: () => void }) {
  const [paso, setPaso] = useState<Paso>('valor');
  const [datos, setDatos] = useState<EleccionDePrestamo>({
    valor: '',
    persona: { acreedor: '', deuda: null },
    interes: { tipo: 'SIN_INTERES', porcentaje: '', fijo: '' },
    fecha: hoy(),
    descripcion: '',
  });
  const { guardando, error, guardado, guardar } = useGuardarRegistro<PrestamoRegistrado>();

  const cambiar = (parcial: Partial<EleccionDePrestamo>) => setDatos((d) => ({ ...d, ...parcial }));

  function guardarPrestamo() {
    const prestamo = datosDelPrestamo(datos);
    void guardar(
      prestamo,
      (claveIdempotencia) => registrarPrestamo(prestamo, claveIdempotencia),
      mensajeAlGuardarPrestamo,
    );
  }

  if (guardado) {
    const { deudaCreada, deuda, prestamo } = guardado;
    const monto = `$ ${formatearPesos(prestamo.monto)}`;
    return (
      <Confirmacion
        mensaje={
          deudaCreada
            ? `Registramos que ${deuda.acreedor} te prestó ${monto}.`
            : `Sumamos ${monto} a lo que ya le debes a ${deuda.acreedor}.`
        }
        aclaracion={ACLARACION_DINERO_RECIBIDO}
        onCerrar={onCerrar}
      />
    );
  }

  return (
    <>
      <EncabezadoRegistro
        titulo="Préstamo recibido"
        paso={ORDEN.indexOf(paso) + 1}
        onCerrar={onCerrar}
      />
      {PASOS[paso]({
        datos,
        guardando,
        error,
        cambiar,
        irA: setPaso,
        guardar: guardarPrestamo,
      })}
    </>
  );
}

type PasoProps = {
  datos: EleccionDePrestamo;
  guardando: boolean;
  error: string | null;
  cambiar: (parcial: Partial<EleccionDePrestamo>) => void;
  irA: (paso: Paso) => void;
  guardar: () => void;
};

// Cada paso dibuja su pantalla y dice a cuál se va hacia adelante y hacia atrás
const PASOS: Record<Paso, (p: PasoProps) => ReactNode> = {
  // El préstamo no es un ingreso propio, pero el valor se pide como cualquier monto
  valor: ({ datos, cambiar, irA }) => (
    <PasoValor
      tipo="INGRESO"
      pregunta="¿Cuánto te prestaron?"
      valor={datos.valor}
      onCambiar={(valor) => cambiar({ valor })}
      onSiguiente={() => irA('quien')}
    />
  ),
  quien: ({ cambiar, irA }) => (
    <PasoPrestamista
      onElegir={(persona) => {
        cambiar({ persona });
        irA(persona.deuda ? 'fecha' : 'interes');
      }}
      onAtras={() => irA('valor')}
    />
  ),
  interes: ({ datos, cambiar, irA }) => (
    <PasoInteres
      interes={datos.interes}
      onCambiar={(parcial) => cambiar({ interes: { ...datos.interes, ...parcial } })}
      onSiguiente={() => irA('fecha')}
      onAtras={() => irA('quien')}
    />
  ),
  fecha: ({ datos, cambiar, irA }) => (
    <PasoFecha
      fecha={datos.fecha}
      onCambiar={(fecha) => cambiar({ fecha })}
      onSiguiente={() => irA('nota')}
      onAtras={() => irA(datos.persona.deuda ? 'quien' : 'interes')}
    />
  ),
  nota: ({ datos, guardando, error, cambiar, irA, guardar }) => (
    <PasoDescripcion
      descripcion={datos.descripcion}
      onCambiar={(descripcion) => cambiar({ descripcion })}
      resumen={{ monto: Number(datos.valor), fecha: datos.fecha }}
      detalles={[
        { etiqueta: 'Te prestó', valor: datos.persona.acreedor },
        { etiqueta: 'Condiciones', valor: condicionesDe(datos) },
      ]}
      avisos={[ACLARACION_DINERO_RECIBIDO]}
      ejemplo="Ej: para el arriendo"
      guardando={guardando}
      error={error}
      onAtras={() => irA('fecha')}
      onGuardar={guardar}
    />
  ),
};
