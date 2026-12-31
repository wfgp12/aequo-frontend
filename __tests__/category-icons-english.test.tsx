import { NewCategorySheet } from '@/components/categories/new-category-sheet';
import { render, screen } from '@testing-library/react-native';

// El selector de iconos en inglés (criteria/22-category-icons.md, #170).
jest.mock('expo-localization', () => require('./helpers/english').ENGLISH);

const NAMES = [
  'tag',
  'food',
  'transport',
  'home',
  'health',
  'money',
  'dots',
  'plus sign',
  'pets',
  'gift',
  'study',
  'travel',
  'clothing',
  'phone',
  'leisure',
];

it('CA-RF47-87 las 15 opciones del selector se llaman en inglés', async () => {
  await render(<NewCategorySheet type="EXPENSE" onClose={jest.fn()} onCreated={jest.fn()} />);

  for (const name of NAMES) {
    expect(screen.getByRole('button', { name: new RegExp(`^${name}$`, 'i') })).toBeOnTheScreen();
  }
});
