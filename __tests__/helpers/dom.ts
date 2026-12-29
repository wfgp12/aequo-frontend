// Pone un DOM de jsdom sobre el entorno de pruebas nativo, para dibujar con react-native-web. No es una prueba.
// No sirve `@jest-environment jsdom`: la preparación de React Native que trae jest-expo falla en él
// («Cannot redefine property: window»). Se importa antes que react-dom, que mira si hay DOM al cargarse.
const { JSDOM } = require('jsdom');

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' });
const target = globalThis as unknown as Record<string, unknown>;

for (const key of Object.getOwnPropertyNames(dom.window)) {
  if (!(key in target)) target[key] = dom.window[key];
}
// Estos ya existen en el entorno nativo (o son de Node), pero tienen que ser los del DOM
for (const key of ['document', 'navigator', 'location', 'history', 'Event', 'EventTarget']) {
  Object.defineProperty(target, key, { configurable: true, value: dom.window[key] });
}
for (const key of ['addEventListener', 'removeEventListener', 'dispatchEvent']) {
  target[key] = dom.window[key].bind(dom.window);
}

export {};
