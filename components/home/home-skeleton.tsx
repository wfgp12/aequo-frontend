import { t } from '@/lib/domain/texts';
import { cn } from '@/lib/utils/utils';
import { View } from 'react-native';

/** Un bloque gris estático: el lugar de algo que aún no llega (sin animación en bucle). */
function Block({ className }: { className: string }) {
  return <View className={cn('rounded-lg bg-muted', className)} />;
}

function CardPlaceholder({ className }: { className?: string }) {
  return (
    <View className={cn('gap-3 rounded-xl border border-border bg-card p-4', className)}>
      <Block className="h-4 w-24" />
      <Block className="h-8 w-32" />
    </View>
  );
}

/**
 * Lo que se ve del Inicio mientras llega la primera respuesta de los movimientos: la forma de la vista completa
 * (barra de periodo y cuatro tarjetas) en bloques grises, sin textos ni controles. Se anuncia como un solo
 * elemento; los bloques son decoración.
 */
export function HomeSkeleton({ desktop }: { desktop: boolean }) {
  return (
    <View
      accessible
      accessibilityLabel={t('homeSummaryLoading')}
      accessibilityState={{ busy: true }}
      className="gap-4"
    >
      <View className={cn('gap-3', desktop && 'flex-row items-center justify-between')}>
        <Block className={cn('h-11', desktop ? 'w-64' : 'w-full')} />
        <Block className={cn('h-11', desktop ? 'w-72' : 'w-full')} />
      </View>
      <View className={desktop ? 'flex-row gap-4' : 'gap-3'}>
        {[0, 1, 2, 3].map((i) => (
          <CardPlaceholder key={i} className={desktop ? 'flex-1' : undefined} />
        ))}
      </View>
    </View>
  );
}
