import { ChartBars } from '@/components/charts/chart-bars';
import { ChartDonut } from '@/components/charts/chart-donut';
import { ChartLine } from '@/components/charts/chart-line';
import { Text } from '@/components/ui/text';
import { ScrollView, View } from 'react-native';

// Pantalla SOLO de desarrollo (paquete 3.2.1): el layout la registra únicamente con __DEV__.
// Sirve para revisar las tres gráficas en web, Expo Go y Android, en modo claro y oscuro. Datos de ejemplo fijos.
const MONTHS = [
  { label: 'Ene', value: 1200000 },
  { label: 'Feb', value: 950000 },
  { label: 'Mar', value: 1800000 },
  { label: 'Abr', value: 700000 },
  { label: 'May', value: 1500000 },
  { label: 'Jun', value: 2100000 },
];
const CATEGORIES = [
  { label: 'Comida', value: 650000 },
  { label: 'Transporte', value: 320000 },
  { label: 'Arriendo', value: 1200000 },
  { label: 'Otros', value: 180000 },
];

export default function DevCharts() {
  return (
    <ScrollView className="flex-1 bg-background" contentContainerClassName="gap-8 p-6">
      <Text variant="h3">Gráficas de prueba</Text>
      <View className="gap-3">
        <Text variant="large">Barras</Text>
        <ChartBars data={MONTHS} description="Egresos por mes, de enero a junio" />
      </View>
      <View className="gap-3">
        <Text variant="large">Dona</Text>
        <ChartDonut
          data={CATEGORIES}
          center="$2.350.000"
          description="Egresos por categoría del mes"
        />
      </View>
      <View className="gap-3">
        <Text variant="large">Línea</Text>
        <ChartLine data={MONTHS} description="Egresos por mes, de enero a junio" />
      </View>
    </ScrollView>
  );
}
