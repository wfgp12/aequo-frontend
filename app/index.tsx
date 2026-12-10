import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useSession } from '@/lib/session/session';
import { Link } from 'expo-router';
import { View } from 'react-native';

// Vista principal provisional: confirma la sesión activa hasta que existan el dashboard y la barra de navegación.
// Los accesos a registrar y al perfil son provisionales hasta que existan el botón "+" y el menú "Más" del diseño.
export default function Home() {
  const { session } = useSession();

  return (
    <View className="flex-1 items-center justify-center gap-6 bg-background p-6">
      <Text variant="h1">Aequo</Text>
      <Text variant="muted">Hola, {session?.user.name}</Text>
      <View className="w-full max-w-[320px] gap-3">
        <Link href={{ pathname: '/new-transaction', params: { type: 'INCOME' } }} asChild>
          <Button className="h-[50px] w-full">
            <Text className="font-semibold">Registrar ingreso</Text>
          </Button>
        </Link>
        <Link href={{ pathname: '/new-transaction', params: { type: 'EXPENSE' } }} asChild>
          <Button variant="secondary" className="h-[50px] w-full">
            <Text className="font-semibold">Registrar egreso</Text>
          </Button>
        </Link>
        <Link href="/transactions" asChild>
          <Button variant="outline">
            <Text>Movimientos</Text>
          </Button>
        </Link>
        <Link href="/reports" asChild>
          <Button variant="outline">
            <Text>Reportes</Text>
          </Button>
        </Link>
        <Link href="/savings-goal" asChild>
          <Button variant="outline">
            <Text>Meta de ahorro</Text>
          </Button>
        </Link>
        <Link href="/cards" asChild>
          <Button variant="outline">
            <Text>Tarjetas</Text>
          </Button>
        </Link>
        <Link href="/loans" asChild>
          <Button variant="outline">
            <Text>Préstamos</Text>
          </Button>
        </Link>
        <Link href="/categories" asChild>
          <Button variant="outline">
            <Text>Mis categorías</Text>
          </Button>
        </Link>
        <Link href="/profile" asChild>
          <Button variant="outline">
            <Text>Mi perfil</Text>
          </Button>
        </Link>
      </View>
    </View>
  );
}
