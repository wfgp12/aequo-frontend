import { CampoPorcentaje } from '@/components/ahorro/campo-porcentaje';
import { CampoMonto } from '@/components/comunes/campo-monto';
import { SelectorDePildoras } from '@/components/comunes/selector-de-pildoras';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { TipoInteres } from '@/lib/api/deudas';
import { leerInteres, type InteresEscrito } from '@/lib/dominio/deudas';
import { View } from 'react-native';

const OPCIONES: { valor: TipoInteres; etiqueta: string }[] = [
  { valor: 'SIN_INTERES', etiqueta: 'Sin interés' },
  { valor: 'TASA', etiqueta: 'Cada mes' },
  { valor: 'MONTO_FIJO', etiqueta: 'Valor fijo' },
];

const CAMPO = 'h-11 rounded-lg border border-input bg-background px-3';

type Props = {
  interes: InteresEscrito;
  onCambiar: (parcial: Partial<InteresEscrito>) => void;
  onSiguiente: () => void;
  onAtras: () => void;
};

function Ayuda({ children }: { children: string }) {
  return (
    <Text variant="muted" className="mt-1 text-xs">
      {children}
    </Text>
  );
}

/** Paso "¿Tiene interés?": sin interés, un porcentaje cada mes o un valor fijo en pesos por toda la deuda. */
export function PasoInteres({ interes, onCambiar, onSiguiente, onAtras }: Props) {
  return (
    <View className="flex-1">
      <Text className="mt-6 text-lg font-semibold">¿Tiene interés?</Text>
      <View className="mt-3 flex-1">
        <SelectorDePildoras
          opciones={OPCIONES}
          valor={interes.tipo}
          onElegir={(tipo) => onCambiar({ tipo })}
        />
        {interes.tipo === 'TASA' ? (
          <View className="mt-4">
            <CampoPorcentaje
              valor={interes.porcentaje}
              onCambiar={(porcentaje) => onCambiar({ porcentaje })}
              etiqueta="Porcentaje de interés al mes"
              sufijo="%"
              className={CAMPO}
            />
            <Ayuda>Ej: 2 es 2 % al mes</Ayuda>
          </View>
        ) : null}
        {interes.tipo === 'MONTO_FIJO' ? (
          <View className="mt-4">
            <CampoMonto
              valor={interes.fijo}
              onCambiar={(fijo) => onCambiar({ fijo })}
              className={CAMPO}
            />
            <Ayuda>Es el interés total, no por mes</Ayuda>
          </View>
        ) : null}
      </View>

      <View className="flex-row gap-3">
        <Button variant="outline" className="h-[50px] flex-1" onPress={onAtras}>
          <Text className="font-semibold">Atrás</Text>
        </Button>
        <Button
          className="h-[50px] flex-1"
          disabled={leerInteres(interes) === null}
          onPress={onSiguiente}
        >
          <Text className="font-semibold">Siguiente</Text>
        </Button>
      </View>
    </View>
  );
}
