import { t } from '@/lib/domain/texts';
import { DateSelector } from '@/components/common/date-selector';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { today, yesterday } from '@/lib/utils/dates';
import { useState } from 'react';
import { View } from 'react-native';

type Props = {
  /** Fecha elegida, en formato YYYY-MM-DD. */
  date: string;
  onChange: (iso: string) => void;
  onNext: () => void;
  onBack: () => void;
  /** «Hoy» y «Ayer» avanzan solas y «Siguiente» queda solo para «Otra fecha». */
  quickPick?: boolean;
};

/** Paso 4: "¿Cuándo fue?". Hoy por defecto, ayer, u otra fecha con calendario. */
export function DateStep({ date, onChange, onNext, onBack, quickPick }: Props) {
  const [other, setOther] = useState(() => date !== today() && date !== yesterday());

  return (
    <View className="flex-1">
      <Text className="mt-6 text-lg font-semibold">{t('whenWasIt')}</Text>
      <View className="mt-3 flex-1">
        <DateSelector
          date={date}
          onChange={onChange}
          onPick={(mode) => {
            if (!quickPick) return;
            setOther(mode === 'other');
            if (mode !== 'other') onNext();
          }}
        />
      </View>

      <View className="flex-row gap-3">
        <Button variant="outline" className="h-[50px] flex-1" onPress={onBack}>
          <Text className="font-semibold">{t('back')}</Text>
        </Button>
        {!quickPick || other ? (
          <Button className="h-[50px] flex-1" onPress={onNext}>
            <Text className="font-semibold">{t('next')}</Text>
          </Button>
        ) : null}
      </View>
    </View>
  );
}
