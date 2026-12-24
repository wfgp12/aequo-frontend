import { draftStorage } from '@/lib/session/draft-storage.web';

// Dónde se guarda el borrador en la web (criteria/14-borrador-registro.md, CA-RF06-110, issue #145).
const values = new Map<string, string>();

beforeAll(() => {
  Object.defineProperty(window, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => void values.set(key, value),
      removeItem: (key: string) => void values.delete(key),
    },
  });
});

it('CA-RF06-110 en la web guarda, lee y borra en localStorage', async () => {
  await draftStorage.set('draft.u1.EXPENSE', 'algo');
  expect(values.get('draft.u1.EXPENSE')).toBe('algo');
  expect(await draftStorage.get('draft.u1.EXPENSE')).toBe('algo');

  await draftStorage.remove('draft.u1.EXPENSE');

  expect(values.size).toBe(0);
});
