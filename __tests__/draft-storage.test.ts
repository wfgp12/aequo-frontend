import { draftStorage } from '@/lib/session/draft-storage';
import { disk, resetDevice } from './helpers/device-storage';

// Dónde se guarda el borrador en Android e iOS (criteria/14-borrador-registro.md, CA-RF06-110, issue #145).
jest.mock('expo-secure-store', () => require('./helpers/device-storage').secureStoreMock());

beforeEach(() => resetDevice());

it('CA-RF06-110 en el teléfono guarda, lee y borra en el almacenamiento seguro', async () => {
  await draftStorage.set('draft.u1.EXPENSE', 'algo');
  expect([...disk.values()]).toContain('algo');
  expect(await draftStorage.get('draft.u1.EXPENSE')).toBe('algo');

  await draftStorage.remove('draft.u1.EXPENSE');

  expect(await draftStorage.get('draft.u1.EXPENSE')).toBeNull();
});
