import { NavLink } from '@/components/navigation/nav-link';
import { NavSheet } from '@/components/navigation/nav-sheet';
import { Button } from '@/components/ui/button';
import { Icon, type IconName } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { t } from '@/lib/domain/texts';
import { useSession } from '@/lib/session/session';
import type { Href } from 'expo-router';
import { Pressable, View } from 'react-native';

type Row = { href: Href; icon: IconName; title: string; subtitle: string };

// Los subtítulos son fijos: los montos del Figma («$ 1.850.000 en deuda») quedan para un paquete posterior
const GROUPS: { title: string; rows: Row[] }[] = [
  {
    title: t('accountsAndDebts'),
    rows: [
      { href: '/cards', icon: 'cards', title: t('myCards'), subtitle: t('cardsSubtitle') },
      { href: '/loans', icon: 'loans', title: t('myLoans'), subtitle: t('loansSubtitle') },
    ],
  },
  {
    title: t('planning'),
    rows: [
      { href: '/budget', icon: 'budget', title: t('budget'), subtitle: t('budgetSubtitle') },
      {
        href: '/savings-goal',
        icon: 'savings',
        title: t('savingsGoal'),
        subtitle: t('savingsGoalSubtitle'),
      },
      {
        href: '/categories',
        icon: 'categories',
        title: t('myCategories'),
        subtitle: t('categoriesSubtitle'),
      },
      {
        href: '/recurring-incomes',
        icon: 'recurring',
        title: t('recurringIncomes'),
        subtitle: t('recurringIncomesSubtitle'),
      },
      {
        href: '/contributions',
        icon: 'contributions',
        title: t('socialSecurity'),
        subtitle: t('socialSecuritySubtitle'),
      },
    ],
  },
];

/** Hoja «Más»: el usuario con su perfil, las pantallas que no caben en la barra y «Cerrar sesión». */
export function MoreSheet({ onClose }: { onClose: () => void }) {
  const { session, signOut } = useSession();
  const user = session?.user;

  return (
    <NavSheet onClose={onClose}>
      <NavLink href="/profile" onPress={onClose}>
        <Pressable className="min-h-14 flex-row items-center gap-3 py-2">
          <View className="flex-1">
            <Text className="text-lg font-semibold" numberOfLines={1}>
              {user?.name || user?.email}
            </Text>
            <Text variant="muted">{t('viewProfile')}</Text>
          </View>
          <Text variant="muted" className="text-xl">
            ›
          </Text>
        </Pressable>
      </NavLink>

      {GROUPS.map((group) => (
        <View key={group.title} className="mt-2 border-t border-border pt-3">
          <Text variant="muted" className="mb-1 text-center text-xs font-semibold uppercase">
            {group.title}
          </Text>
          {group.rows.map((row) => (
            <NavLink key={row.title} href={row.href} onPress={onClose}>
              <Pressable className="min-h-14 flex-row items-center gap-3 py-2">
                <Icon name={row.icon} size={22} />
                <View className="flex-1">
                  <Text>{row.title}</Text>
                  <Text variant="muted">{row.subtitle}</Text>
                </View>
              </Pressable>
            </NavLink>
          ))}
        </View>
      ))}

      <View className="mt-2 gap-3 border-t border-border pt-4">
        {/* La sesión de prueba no es una cuenta: no hay nada que cerrar */}
        {session?.test ? null : (
          <Button variant="outline" className="h-[50px] w-full" onPress={() => void signOut()}>
            <Text className="font-semibold">{t('signOut')}</Text>
          </Button>
        )}
        <Button variant="ghost" className="h-[50px] w-full" onPress={onClose}>
          <Text>{t('close')}</Text>
        </Button>
      </View>
    </NavSheet>
  );
}
