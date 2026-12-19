import { BackArrow } from '@/components/common/back-arrow';
import type { SectionPath } from '@/lib/domain/navigation';
import { t } from '@/lib/domain/texts';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { LoadFailure } from '@/lib/hooks/use-remote-list';
import { cn } from '@/lib/utils/utils';
import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';

type FrameProps = {
  title: string;
  /** Línea pequeña bajo el título. */
  subtitle?: string;
  /** Lo que va bajo el título y se ve siempre, cargue o no (por ejemplo, un selector). */
  header?: ReactNode;
  /** Hoja o diálogo que se abre sobre la pantalla. */
  sheet?: ReactNode;
  /** La ruta de la pantalla si es una entrada de la barra de navegación: con la barra visible no lleva "Volver". */
  section?: SectionPath;
  /** Con true, "Volver" no hace nada (por ejemplo, mientras algo se guarda). */
  backDisabled?: boolean;
  /** Con true, el lector de pantalla ignora la pantalla y solo lee la hoja que la cubre. */
  coveredBySheet?: boolean;
  children: ReactNode;
};

type StatusProps = {
  /** Lo que anuncia el lector de pantalla mientras carga: "Cargando tus tarjetas". */
  loadingLabel: string;
  loading: boolean;
  failure: LoadFailure | null;
  onRetry: () => void;
  /** Lo que se ve cuando ya cargó. */
  children: ReactNode;
};

/** Lo que se ve de una consulta remota: el indicador mientras carga, el aviso de fallo con "Reintentar" o el contenido. */
export function ListState({ loadingLabel, loading, failure, onRetry, children }: StatusProps) {
  if (loading) {
    return (
      <View className="items-center py-10">
        <ActivityIndicator accessibilityLabel={loadingLabel} />
      </View>
    );
  }
  if (failure) {
    return (
      <View className="items-center gap-3 py-6">
        <Text variant="muted" role="alert" className="text-center">
          {failure.message}
        </Text>
        {failure.retry ? (
          <Button variant="outline" onPress={onRetry}>
            <Text>{t('retry')}</Text>
          </Button>
        ) : null}
      </View>
    );
  }
  return <>{children}</>;
}

/** El marco de las pantallas de tarjetas: encabezado con "Volver" y el título, el contenido que se desplaza y la hoja. */
export function ScreenFrame({
  title,
  subtitle,
  header,
  sheet,
  backDisabled,
  coveredBySheet,
  section,
  children,
}: FrameProps) {
  return (
    <View className="flex-1 bg-background px-5 pt-12">
      <ScrollView
        className="w-full max-w-[420px] flex-1 self-center"
        contentContainerClassName="gap-3 pb-8"
        keyboardShouldPersistTaps="handled"
        accessibilityElementsHidden={coveredBySheet}
        importantForAccessibility={coveredBySheet ? 'no-hide-descendants' : 'auto'}
      >
        <View className="mb-1 flex-row items-center gap-3">
          <BackArrow section={section} disabled={backDisabled} />
          <View>
            <Text className="text-xl font-bold">{title}</Text>
            {subtitle ? <Text variant="muted">{subtitle}</Text> : null}
          </View>
        </View>

        {header}
        {children}
      </ScrollView>
      {sheet}
    </View>
  );
}

/** Pantalla de una lista del backend: encabezado con "Volver", indicador de carga, aviso de fallo y la lista. */
export function ListScreen({
  title,
  subtitle,
  header,
  sheet,
  children,
  coveredBySheet,
  backDisabled,
  section,
  ...status
}: FrameProps & StatusProps) {
  return (
    <ScreenFrame
      title={title}
      subtitle={subtitle}
      header={header}
      sheet={sheet}
      coveredBySheet={coveredBySheet}
      backDisabled={backDisabled}
      section={section}
    >
      <ListState {...status}>{children}</ListState>
    </ScreenFrame>
  );
}

/** Fila tocable de la lista: título y detalle; el lector de pantalla los lee juntos ("Netflix, $ 45.000 al mes"). */
export function ListRow({
  title,
  detail,
  right,
  rightLabel,
  withArrow,
  selected,
  onPress,
}: {
  title: string;
  /** Una línea pequeña bajo el título; sin ella, la fila lleva solo el título. */
  detail?: string;
  /** Para las listas donde se elige una fila: la elegida se anuncia como seleccionada y se resalta. */
  selected?: boolean;
  /** Un valor a la derecha (un saldo) y cómo lo dice el lector de pantalla: "Saldo $ 550.000". */
  right?: string;
  rightLabel?: string;
  /** "›" a la derecha, para las listas que la llevan en el diseño. */
  withArrow?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[title, detail, right ? (rightLabel ?? right) : undefined]
        .filter((part) => part !== undefined)
        .join(', ')}
      accessibilityState={selected === undefined ? undefined : { selected }}
      onPress={onPress}
      className={cn(
        'min-h-14 flex-row items-center gap-3 rounded-xl border border-border bg-card px-4 py-2',
        selected && 'border-foreground',
      )}
    >
      <View className="flex-1">
        <Text className="font-semibold">{title}</Text>
        {detail === undefined ? null : <Text variant="muted">{detail}</Text>}
      </View>
      {right ? <Text className="font-semibold">{right}</Text> : null}
      {selected ? (
        <Text className="text-xl font-semibold" importantForAccessibility="no-hide-descendants">
          ✓
        </Text>
      ) : null}
      {withArrow ? (
        <Text variant="muted" className="text-xl">
          ›
        </Text>
      ) : null}
    </Pressable>
  );
}

/** Botón punteado del final de la lista: "+ Agregar tarjeta". */
export function AddButton({ text, onPress }: { text: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={text}
      onPress={onPress}
      className="min-h-14 items-center justify-center rounded-xl border border-dashed border-border"
    >
      <Text variant="muted" className="font-semibold">
        {text}
      </Text>
    </Pressable>
  );
}
