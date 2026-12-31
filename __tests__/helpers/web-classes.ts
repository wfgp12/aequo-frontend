import { Platform } from 'react-native';

// Jest corre como iOS y `Platform.select({ web: '...' })` descarta las clases de la web (cursor encima, foco de
// teclado). Con esto, cuando la opción web es un texto (una lista de clases), se entrega esa. No es una prueba.
// Se importa antes que cualquier componente, porque las variantes de los botones se arman al cargar el módulo.
const select = Platform.select;
Platform.select = ((spec: Record<string, unknown>) =>
  typeof spec.web === 'string' ? spec.web : select(spec)) as typeof Platform.select;
