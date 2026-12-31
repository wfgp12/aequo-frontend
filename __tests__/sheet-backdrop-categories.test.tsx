import { CategoryList } from '@/components/categories/category-list';
import { createCategory, listCategories, type Category } from '@/lib/api/categories';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { animations, openModals, tapBackdrop } from './helpers/sheets';

// El fondo de la hoja «Nueva categoría» (criteria/12-ajustes-iphone.md, CA-RF49-14 y CA-RF49-17, issue #138): tocarlo
// la cierra sin guardar; entra con la animación «fade». El backend se simula en el borde del adaptador.
jest.mock('@/lib/api/categories', () => ({ listCategories: jest.fn(), createCategory: jest.fn() }));

const FOOD: Category = {
  id: 'c1',
  name: 'Alimentación',
  type: 'EXPENSE',
  isDefault: true,
  systemKey: 'FOOD',
  icon: 'TAG' as const,
  entries: 0,
  usageCount: 0,
};

async function openSheet() {
  await render(<CategoryList type="EXPENSE" onSelect={jest.fn()} />);
  await screen.findByText('Alimentación');
  await fireEvent.press(screen.getByLabelText('Agregar categoría'));
  await screen.findByText('Nueva categoría');
}

beforeEach(() => {
  jest.mocked(listCategories).mockReset().mockResolvedValue([FOOD]);
  jest.mocked(createCategory).mockReset();
});

describe('El fondo de la hoja de categoría', () => {
  it('CA-RF49-14 tocar el fondo cierra «Nueva categoría» sin guardar nada y la lista sigue ahí', async () => {
    await openSheet();
    await fireEvent.changeText(screen.getByLabelText('Nombre'), 'Plantas');

    await tapBackdrop();

    await waitFor(() => expect(screen.queryByText('Nueva categoría')).toBeNull());
    expect(createCategory).not.toHaveBeenCalled();
    expect(openModals()).toHaveLength(0);
    expect(screen.getByText('Alimentación')).toBeOnTheScreen();
  });

  it('CA-RF49-17 la hoja «Nueva categoría» entra con la animación «fade»', async () => {
    await openSheet();

    expect(animations()).toEqual(['fade']);
  });
});
