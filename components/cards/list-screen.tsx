import { pressedState } from '@/lib/utils/a11y';
import { Icon } from '@/components/ui/icon';
import { BackArrow } from '@/components/common/back-arrow';
import { isDesktop, type SectionPath } from '@/lib/domain/navigation';
import { t } from '@/lib/domain/texts';
import { PanelContext } from '@/components/cards/form-sheet';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { LoadFailure } from '@/lib/hooks/use-remote-list';
import { cn } from '@/lib/utils/utils';
import { useState, type ReactNode } from 'react';
import { Lock, LockReport, Pressable } from '@/components/ui/lock';
import { ActivityIndicator, ScrollView, useWindowDimensions, View } from 'react-native';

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
  /** Escritorio: la pantalla usa el ancho de contenido, con la lista a la izquierda y el panel a la derecha. */
  wide?: boolean;
  /** Escritorio (con `wide`): el botón de la cabecera, a la derecha del título ("+ Nueva categoría"). */
  action?: ReactNode;
  /** Escritorio (con `wide`): el panel lateral abierto, a la derecha de la lista. */
  panel?: ReactNode;
  /** Escritorio (con `wide`): un segundo panel gris junto a la lista (por ejemplo, "Gastos variables"). */
  aside?: ReactNode;
  /** Escritorio (con `wide`): lo que va debajo de las dos columnas, a todo el ancho. */
  below?: ReactNode;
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

/** El marco de escritorio (≥ 768 px): cabecera en una fila, la lista en un panel gris y el panel lateral a la derecha. */
function DesktopFrame({
  title,
  subtitle,
  header,
  action,
  panel,
  aside,
  below,
  section,
  children,
}: FrameProps) {
  // El panel está guardando: nada de lo de al lado puede reemplazarlo (CA-RF06-163)
  const [busy, setBusy] = useState(false);
  return (
    <View className="flex-1 bg-background px-5 pt-12">
      <ScrollView
        className="w-full max-w-[1040px] flex-1 self-center"
        contentContainerClassName="gap-6 pb-8"
        keyboardShouldPersistTaps="handled"
      >
        <Lock locked={busy}>
          <View className="flex-row items-center gap-4">
            <BackArrow section={section} />
            <View>
              <Text className="text-3xl font-bold">{title}</Text>
              {subtitle ? <Text variant="muted">{subtitle}</Text> : null}
            </View>
            {header}
            <View className="flex-1" />
            {action}
          </View>
        </Lock>

        <View className="flex-row items-start gap-6">
          <Lock locked={busy}>
            <View
              className={cn('flex-1 gap-3 rounded-xl bg-muted p-5', aside ? '' : 'max-w-[576px]')}
            >
              {children}
            </View>
            {aside ? <View className="flex-1 gap-3 rounded-xl bg-muted p-5">{aside}</View> : null}
          </Lock>
          {panel ? (
            <View className="w-[360px]">
              <LockReport value={setBusy}>
                <PanelContext.Provider value>{panel}</PanelContext.Provider>
              </LockReport>
            </View>
          ) : null}
        </View>

        <Lock locked={busy}>{below}</Lock>
      </ScrollView>
    </View>
  );
}

/** El marco de las pantallas de tarjetas: encabezado con "Volver" y el título, el contenido que se desplaza y la hoja. */
export function ScreenFrame(props: FrameProps) {
  const desktop = isDesktop(useWindowDimensions().width);
  return props.wide && desktop ? <DesktopFrame {...props} /> : <MobileFrame {...props} />;
}

function MobileFrame({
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
  wide,
  action,
  panel,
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
      wide={wide}
      action={action}
      panel={panel}
    >
      <ListState {...status}>{children}</ListState>
    </ScreenFrame>
  );
}

/** Fila tocable de la lista: título y detalle; el lector de pantalla los lee juntos ("Netflix, $ 45.000 al mes"). */
export function ListRow({
  left,
  title,
  detail,
  right,
  rightLabel,
  note,
  withArrow,
  selected,
  onPress,
}: {
  /** Un dibujo antes del título. */
  left?: ReactNode;
  title: string;
  /** Una línea pequeña bajo el título; sin ella, la fila lleva solo el título. */
  detail?: string;
  /** Para las listas donde se elige una fila: la elegida se anuncia como seleccionada y se resalta. */
  selected?: boolean;
  /** Un valor a la derecha (un saldo) y cómo lo dice el lector de pantalla: "Saldo $ 550.000". */
  right?: string;
  rightLabel?: string;
  /** Otra línea pequeña bajo el detalle; el lector de pantalla la dice al final, después del valor. */
  note?: string;
  /** Flecha a la derecha, para las listas que la llevan en el diseño. */
  withArrow?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[title, detail, right ? (rightLabel ?? right) : undefined, note]
        .filter(Boolean)
        .join(', ')}
      {...(selected === undefined ? {} : pressedState(selected))}
      onPress={onPress}
      className={cn(
        'min-h-14 flex-row items-center gap-3 rounded-xl border border-border bg-card px-4 py-2',
        selected && 'border-foreground',
      )}
    >
      {left}
      <View className="min-w-0 flex-1">
        <Text className="font-semibold">{title}</Text>
        {detail === undefined ? null : <Text variant="muted">{detail}</Text>}
        {note ? <Text variant="muted">{note}</Text> : null}
      </View>
      {right ? <Text className="shrink-0 font-semibold">{right}</Text> : null}
      {selected ? <Icon name="check" size={20} /> : null}
      {withArrow ? <Icon name="chevron" size={20} tone="muted" /> : null}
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
