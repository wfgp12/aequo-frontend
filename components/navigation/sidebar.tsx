import { NavLink } from '@/components/navigation/nav-link';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { sectionOf, SECTIONS } from '@/lib/domain/navigation';
import { t } from '@/lib/domain/texts';
import { useSingleTap } from '@/lib/hooks/use-single-tap';
import { useSession } from '@/lib/session/session';
import { cn } from '@/lib/utils/utils';
import { usePathname, useRouter } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';

/** Barra lateral de escritorio: logo, las diez secciones, los botones de registro y el usuario al pie. */
export function Sidebar() {
  const router = useRouter();
  const pathname = usePathname();
  const singleTap = useSingleTap();
  const { session, signOut } = useSession();
  const user = session?.user;
  const current = sectionOf(pathname);

  function register(type: 'INCOME' | 'EXPENSE') {
    // Ya en el registro, un toque tardío lo reemplaza en lugar de apilar otro
    const open = pathname === '/new-transaction' ? router.replace : router.push;
    singleTap(() => open({ pathname: '/new-transaction', params: { type } }));
  }

  return (
    <View className="w-64 border-r border-border bg-background px-3 py-6">
      <Text className="mb-4 px-3 text-xl font-extrabold">Aequo</Text>

      <ScrollView className="flex-1">
        {SECTIONS.map(({ path, label, icon }) => {
          const selected = current === path;
          return (
            <NavLink key={path} href={path} replace>
              <Pressable
                accessibilityRole="link"
                accessibilityLabel={label}
                accessibilityState={{ selected }}
                aria-current={selected ? 'page' : undefined}
                className={cn(
                  'min-h-11 flex-row items-center gap-3 rounded-lg px-3',
                  selected && 'bg-muted',
                )}
              >
                <Icon name={icon} size={20} tone={selected ? 'foreground' : 'muted'} />
                <Text className={selected ? 'font-semibold' : 'text-muted-foreground'}>
                  {label}
                </Text>
              </Pressable>
            </NavLink>
          );
        })}
      </ScrollView>

      <View className="gap-2">
        <Button
          variant="outline"
          className="h-12 w-full border-foreground"
          onPress={() => register('INCOME')}
        >
          <Text className="font-semibold">{t('sidebarIncome')}</Text>
        </Button>
        <Button
          variant="ghost"
          className="h-12 w-full bg-muted"
          onPress={() => register('EXPENSE')}
        >
          <Text className="font-semibold">{t('sidebarExpense')}</Text>
        </Button>
        <NavLink href="/profile">
          <Pressable className="min-h-14 justify-center px-3">
            <Text className="font-semibold" numberOfLines={1}>
              {user?.name || user?.email}
            </Text>
            <Text variant="muted" className="text-xs">
              {t('viewProfile')}
            </Text>
          </Pressable>
        </NavLink>
        {session?.test ? null : (
          <Button variant="ghost" className="h-11 w-full" onPress={() => void signOut()}>
            <Text className="text-muted-foreground">{t('signOut')}</Text>
          </Button>
        )}
      </View>
    </View>
  );
}
