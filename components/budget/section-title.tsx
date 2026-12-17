import { Text } from '@/components/ui/text';

/** El título de una sección de Presupuesto: en mayúsculas y apagado, como en el diseño ("GASTOS FIJOS"). */
export function SectionTitle({ children }: { children: string }) {
  return (
    <Text variant="muted" className="mt-2 text-xs font-semibold uppercase">
      {children}
    </Text>
  );
}
