import { Icon } from '@/components/ui/icon';
import { render, screen } from '@testing-library/react-native';
import { Platform } from 'react-native';

// El ícono en el teléfono (criteria/18-qa-findings.md, CA-RNF06-22, issue #167).

/** Si el ícono, o algo que lo envuelve, lleva esa propiedad con ese valor. */
function hasProp(name: string, value: unknown) {
  let element = screen.queryByTestId('icon-home', { includeHiddenElements: true });
  while (element && element.props[name] !== value) element = element.parent;
  return element !== null;
}

it.each(['ios', 'android'] as const)(
  'CA-RNF06-22 en %s el ícono sigue oculto al lector de pantalla',
  async (os) => {
    jest.replaceProperty(Platform, 'OS', os);
    await render(<Icon name="home" />);

    expect(hasProp('accessibilityElementsHidden', true)).toBe(true);
    expect(hasProp('importantForAccessibility', 'no-hide-descendants')).toBe(true);
  },
);
