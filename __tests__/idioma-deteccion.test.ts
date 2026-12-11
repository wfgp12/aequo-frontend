// Elección del idioma (criterios/08-idiomas.md, CA-RF47-01 a 03): una tabla de casos sobre `deviceLanguage()`, que
// no recibe nada, lee `getLocales()` cada vez y devuelve 'es' o 'en'.
const mockGetLocales = jest.fn();
jest.mock('expo-localization', () => ({ getLocales: () => mockGetLocales() }));

/** Se pide al usarla: mientras no exista, falla cada caso y no el archivo entero. */
const deviceLanguage = (): string => require('@/lib/utils/language').deviceLanguage();

const locale = (tag: string) => ({ languageTag: tag, languageCode: tag.split('-')[0] });
const device = (...tags: string[]) => mockGetLocales.mockReturnValue(tags.map(locale));

describe('Idioma del dispositivo', () => {
  beforeEach(() => mockGetLocales.mockReset());

  it.each(['en-US', 'en-GB', 'en-CO'])('CA-RF47-01 con %s la app está en inglés', (tag) => {
    device(tag);

    expect(deviceLanguage()).toBe('en');
  });

  it.each(['es-CO', 'es-ES', 'es-US'])('CA-RF47-02 con %s la app está en español', (tag) => {
    device(tag);

    expect(deviceLanguage()).toBe('es');
  });

  it.each([
    ['fr-FR', [locale('fr-FR')]],
    ['pt-BR', [locale('pt-BR')]],
    ['fr-FR y después en-US (solo cuenta el primero)', [locale('fr-FR'), locale('en-US')]],
    ['un idioma sin código (null)', [{ languageTag: 'und', languageCode: null }]],
    ['un idioma con el código vacío', [{ languageTag: '', languageCode: '' }]],
    ['ningún idioma', []],
  ])('CA-RF47-03 con %s la app está en español', (_case, locales) => {
    mockGetLocales.mockReturnValue(locales);

    expect(deviceLanguage()).toBe('es');
  });

  it('CA-RF47-01 el idioma se lee del dispositivo cada vez que se pregunta', () => {
    device('en-US');
    expect(deviceLanguage()).toBe('en');
    device('es-CO');
    expect(deviceLanguage()).toBe('es');
  });
});
