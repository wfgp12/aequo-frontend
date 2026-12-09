import { BotonAgregar, EstadoDeLista } from '@/components/tarjetas/pantalla-de-lista';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { buscarPersona, MAX_ACREEDOR, personasDe, type Persona } from '@/lib/dominio/deudas';
import { useDeudas } from '@/lib/hooks/use-deudas';
import { useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';

type Props = { onElegir: (persona: Persona) => void; onAtras: () => void };

/** Paso "¿Quién te prestó?": las personas que ya existen o el nombre de una nueva. */
export function PasoPrestamista({ onElegir, onAtras }: Props) {
  const { cargando, items, fallo, recargar } = useDeudas();
  // null: todavía no se tocó "+ Nuevo prestamista"
  const [nombre, setNombre] = useState<string | null>(null);

  return (
    <View className="flex-1">
      <Text className="mt-6 text-lg font-semibold">¿Quién te prestó?</Text>
      <ScrollView
        className="mt-3 flex-1"
        contentContainerClassName="gap-2"
        keyboardShouldPersistTaps="handled"
      >
        <EstadoDeLista
          etiquetaDeCarga="Cargando tus préstamos"
          cargando={cargando}
          fallo={fallo}
          onReintentar={recargar}
        >
          {personasDe(items).map((persona) => (
            <Button
              key={persona}
              variant="outline"
              className="min-h-14 justify-start"
              onPress={() => onElegir(buscarPersona(items, persona))}
            >
              <Text>{persona}</Text>
            </Button>
          ))}
          {nombre === null ? (
            <BotonAgregar texto="+ Nuevo prestamista" onPress={() => setNombre('')} />
          ) : (
            <View className="mt-2 gap-1">
              <Text variant="muted" className="text-xs">
                ¿Cómo se llama?
              </Text>
              <TextInput
                value={nombre}
                onChangeText={setNombre}
                autoFocus
                maxLength={MAX_ACREEDOR}
                accessibilityLabel="¿Cómo se llama?"
                className="h-11 rounded-lg border border-input bg-background px-3 text-foreground"
              />
            </View>
          )}
        </EstadoDeLista>
      </ScrollView>

      <View className="mt-3 flex-row gap-3">
        <Button variant="outline" className="h-[50px] flex-1" onPress={onAtras}>
          <Text className="font-semibold">Atrás</Text>
        </Button>
        {nombre === null ? null : (
          <Button
            className="h-[50px] flex-1"
            disabled={nombre.trim() === ''}
            onPress={() => onElegir(buscarPersona(items, nombre))}
          >
            <Text className="font-semibold">Siguiente</Text>
          </Button>
        )}
      </View>
    </View>
  );
}
