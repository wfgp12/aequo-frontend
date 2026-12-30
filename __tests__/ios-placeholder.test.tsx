import { AmountField } from '@/components/common/amount-field';
import { TextField } from '@/components/cards/form-sheet';
import { CategoryList } from '@/components/categories/category-list';
import { DescriptionStep } from '@/components/register/description-step';
import { listCategories } from '@/lib/api/categories';
import { fireEvent, render, screen } from '@testing-library/react-native';

// Los campos de texto en el iPhone (criteria/12-ajustes-iphone.md, CA-RF49-23, issue #138): llevan
// `lineBreakModeIOS="tail"` y conservan su placeholder gris (#757B81). Es una muestra representativa de los campos de
// la app; cómo se ve el placeholder en el iPhone se revisa a mano.
jest.mock('@/lib/api/categories', () => ({ listCategories: jest.fn(), createCategory: jest.fn() }));

const GREY = '#757B81';
/** Lo que debe cumplir cada campo de texto de la muestra. */
function expectIosField(field: { props: Record<string, unknown> }) {
  expect(field.props.lineBreakModeIOS).toBe('tail');
  expect(field.props.placeholderTextColor).toBe(GREY);
}

beforeEach(() => {
  jest.mocked(listCategories).mockReset().mockResolvedValue([]);
});

describe('Campos de texto de la app', () => {
  it('CA-RF49-23 el monto lleva «tail» y su placeholder gris', async () => {
    await render(<AmountField value="" onChange={jest.fn()} />);

    expectIosField(screen.getByPlaceholderText('$ 0,00'));
  });

  it('CA-RF49-23 un campo de hoja de formulario lleva «tail» y su placeholder gris', async () => {
    await render(
      <TextField label="Alias" value="" onChange={jest.fn()} placeholder="Ej.: Visa Bancolombia" />,
    );

    expectIosField(screen.getByPlaceholderText('Ej.: Visa Bancolombia'));
  });

  it('CA-RF49-23 la nota del registro lleva «tail» y su placeholder gris', async () => {
    await render(
      <DescriptionStep
        description=""
        onChange={jest.fn()}
        summary={{
          amount: 45000,
          category: 'Alimentación',
          method: 'Efectivo',
          date: '2026-09-17',
        }}
        saving={false}
        error={null}
        onBack={jest.fn()}
        onSave={jest.fn()}
      />,
    );

    expectIosField(screen.getByLabelText('Nota'));
  });

  it('CA-RF49-23 el buscador de categorías y el nombre de la hoja «Nueva categoría» llevan «tail» y su placeholder gris', async () => {
    await render(<CategoryList type="EXPENSE" onSelect={jest.fn()} />);

    expectIosField(await screen.findByLabelText('Buscar categoría'));
    await fireEvent.press(screen.getByLabelText('Agregar categoría'));
    await screen.findByText('Nueva categoría');
    expectIosField(screen.getByLabelText('Nombre'));
  });
});
