import Root from '@/app/+html';
import type { ReactElement } from 'react';

// La descripción de la página web (criteria/17-web-vitals-accesibilidad.md, issue #158). `+html.tsx` solo se ejecuta
// al exportar la web, en Node: se dibuja a texto como lo hace la exportación.
jest.mock('expo-router/html', () => ({
  ScrollViewStyleReset: () => null,
  useServerDocumentContext: () => ({}),
}));
// Con `require`: el proyecto no trae los tipos de react-dom
const { renderToStaticMarkup } = require('react-dom/server.node') as {
  renderToStaticMarkup: (node: ReactElement) => string;
};

it('CA-RNF05-189 la página exportada tiene una sola descripción, en español y sobre las finanzas personales', () => {
  const html = renderToStaticMarkup(
    <Root>
      <div />
    </Root>,
  );

  const descriptions = [...html.matchAll(/<meta name="description" content="([^"]*)"/g)];
  expect(descriptions).toHaveLength(1);
  expect(descriptions[0][1]).toContain('Aequo');
  expect(descriptions[0][1]).toContain('finanzas personales');
});
