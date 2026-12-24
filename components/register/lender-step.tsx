import { Input } from '@/components/ui/input';
import { t } from '@/lib/domain/texts';
import { AddButton, ListState } from '@/components/cards/list-screen';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { findLender, MAX_CREDITOR_LENGTH, lendersOf, type Lender } from '@/lib/domain/debts';
import { useDebts } from '@/lib/hooks/use-debts';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

type Props = { onSelect: (lender: Lender) => void; onBack: () => void };

/** Paso "¿Quién te prestó?": las personas que ya existen o el nombre de una nueva. */
export function LenderStep({ onSelect, onBack }: Props) {
  const { loading, items, failure, reload } = useDebts();
  // null: todavía no se tocó "+ Nuevo prestamista"
  const [name, setName] = useState<string | null>(null);

  return (
    <View className="flex-1">
      <Text className="mt-6 text-lg font-semibold">{t('whoLent')}</Text>
      <ScrollView
        className="mt-3 flex-1"
        contentContainerClassName="gap-2"
        keyboardShouldPersistTaps="handled"
      >
        <ListState
          loadingLabel={t('loadingLoans')}
          loading={loading}
          failure={failure}
          onRetry={reload}
        >
          {lendersOf(items).map((lender) => (
            <Button
              key={lender}
              variant="outline"
              className="min-h-14 justify-start"
              onPress={() => onSelect(findLender(items, lender))}
            >
              <Text>{lender}</Text>
            </Button>
          ))}
          {name === null ? (
            <AddButton text={t('newLender')} onPress={() => setName('')} />
          ) : (
            <View className="mt-2 gap-1">
              <Text variant="muted" className="text-xs">
                {t('lenderName')}
              </Text>
              <Input
                value={name}
                onChangeText={setName}
                autoFocus
                maxLength={MAX_CREDITOR_LENGTH}
                accessibilityLabel={t('lenderName')}
                className="h-11 rounded-lg border border-input bg-background px-3 text-foreground"
              />
            </View>
          )}
        </ListState>
      </ScrollView>

      <View className="mt-3 flex-row gap-3">
        <Button variant="outline" className="h-[50px] flex-1" onPress={onBack}>
          <Text className="font-semibold">{t('back')}</Text>
        </Button>
        {name === null ? null : (
          <Button
            className="h-[50px] flex-1"
            disabled={name.trim() === ''}
            onPress={() => onSelect(findLender(items, name))}
          >
            <Text className="font-semibold">{t('next')}</Text>
          </Button>
        )}
      </View>
    </View>
  );
}
