import * as SecureStore from 'expo-secure-store';

// Nativo: Keychain/Keystore (máximo 2048 bytes por valor). La versión web está en draft-storage.web.ts.
export const draftStorage = {
  get: (key: string) => SecureStore.getItemAsync(key),
  set: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  remove: (key: string) => SecureStore.deleteItemAsync(key),
};
