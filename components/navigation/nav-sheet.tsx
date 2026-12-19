import type { ReactNode } from 'react';
import { Modal, ScrollView, View } from 'react-native';

/** Hoja que sube desde abajo sobre la pantalla (la de «Más» y la de «+»); se cierra con su botón «Cerrar». */
export function NavSheet({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  return (
    <Modal transparent animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 justify-end bg-black/50">
        <View
          accessibilityViewIsModal
          className="max-h-[720px] w-full max-w-[420px] self-center rounded-t-3xl bg-background px-5 pb-6 pt-4"
        >
          <ScrollView keyboardShouldPersistTaps="handled">{children}</ScrollView>
        </View>
      </View>
    </Modal>
  );
}
