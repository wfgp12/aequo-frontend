import { CampoMonto } from '@/components/comunes/campo-monto';
import { Confirmacion } from '@/components/registro/confirmacion';
import { SelectorDeFecha } from '@/components/comunes/selector-de-fecha';
import {
  Campo,
  CampoTexto,
  ESTILO_CAMPO,
  HojaFormulario,
  MarcoDeHoja,
} from '@/components/tarjetas/hoja-formulario';
import { Text } from '@/components/ui/text';
import { registrarAbono, type AbonoRegistrado, type DeudaConCifras } from '@/lib/api/deudas';
import { MAX_DESCRIPCION } from '@/lib/api/transacciones';
import {
  deudaDesactualizada,
  leerAbono,
  mensajeAlGuardarAbono,
  pesos,
  rechazoDeAbono,
} from '@/lib/dominio/deudas';
import { hoy } from '@/lib/utilidades/fechas';
import { useGuardarRegistro } from '@/lib/hooks/use-guardar-registro';
import { useRef, useState } from 'react';
import { View } from 'react-native';

type Props = {
  deuda: DeudaConCifras;
  onCerrar: () => void;
  /** Algo cambió en el servidor (se registró el abono o se descubrió que la deuda ya no admite abonos). */
  onCambio: () => void;
};

/**
 * Hoja "Pago de deuda": monto, fecha y una nota opcional. Al guardar muestra la confirmación con lo que todavía se
 * debe (el saldo que dio el backend); al cerrarla, el detalle vuelve a pedir la deuda y sus abonos.
 */
export function HojaAbono({ deuda, onCerrar, onCambio }: Props) {
  const [monto, setMonto] = useState('');
  const [fecha, setFecha] = useState(hoy);
  const [nota, setNota] = useState('');
  const { guardando, error, guardado, guardar, avisar } =
    useGuardarRegistro<AbonoRegistrado>(rechazoDeAbono);
  // El servidor dijo que la deuda ya está pagada o ya no existe: el detalle de atrás debe ponerse al día al cerrar
  const desactualizada = useRef(false);

  // Cualquier cambio en el formulario deja de mostrar el aviso anterior
  const cambiar =
    <T,>(poner: (valor: T) => void) =>
    (nuevo: T) => {
      poner(nuevo);
      avisar(null);
    };

  function enviar() {
    const lectura = leerAbono(monto, fecha, nota);
    if ('error' in lectura) return avisar(lectura.error);
    const { datos } = lectura;
    return guardar(
      datos,
      (clave) =>
        registrarAbono(deuda.id, datos, clave).catch((e: unknown) => {
          if (deudaDesactualizada(e)) desactualizada.current = true;
          throw e;
        }),
      mensajeAlGuardarAbono,
    );
  }

  function terminar() {
    onCambio();
    onCerrar();
  }

  function cerrar() {
    // Con el guardado en vuelo no se puede salir: si se guarda, el usuario tiene que ver la confirmación
    if (guardando) return;
    if (desactualizada.current) onCambio();
    onCerrar();
  }

  if (guardado) {
    const { abono, deuda: nueva } = guardado;
    return (
      <MarcoDeHoja titulo="Pago de deuda" onCerrar={terminar}>
        <View className="py-6">
          <Confirmacion
            mensaje={`Registramos tu abono de ${pesos(abono.monto)} a ${nueva.acreedor}.`}
            aclaracion={
              nueva.saldada
                ? `Ya no le debes nada a ${nueva.acreedor}.`
                : `Todavía le debes ${pesos(nueva.saldo)}.`
            }
            onCerrar={terminar}
          />
        </View>
      </MarcoDeHoja>
    );
  }

  return (
    <HojaFormulario
      titulo="Pago de deuda"
      onCerrar={cerrar}
      aviso={error}
      guardando={guardando}
      textoGuardar="Guardar abono"
      onGuardar={() => {
        void enviar();
      }}
    >
      <Text
        variant="muted"
        className="mt-2"
      >{`${deuda.acreedor} · Saldo ${pesos(deuda.saldo)}`}</Text>
      <Campo etiqueta="Monto del abono">
        <CampoMonto valor={monto} onCambiar={cambiar(setMonto)} className={ESTILO_CAMPO} />
      </Campo>
      <Campo etiqueta="Fecha">
        <SelectorDeFecha fecha={fecha} onCambiar={cambiar(setFecha)} />
      </Campo>
      <CampoTexto
        etiqueta="Nota (opcional)"
        nombre="Nota"
        valor={nota}
        onCambiar={(texto) => cambiar(setNota)(texto.slice(0, MAX_DESCRIPCION))}
        maxLength={MAX_DESCRIPCION}
      />
    </HojaFormulario>
  );
}
