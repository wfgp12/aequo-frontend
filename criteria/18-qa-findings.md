# Criterios de aceptación — 18. Hallazgos de QA y reglas de interfaz

Estado: Aprobado 2026-12-29. Issue #160, modo ligero.

Nueve hallazgos del recorrido de QA del #158 y de `docs/ui/ux-review-2026-12-23.md`. Cumplen RNF-02, RNF-04, RNF-05, RNF-06 y CLAUDE.md §5.2.

Convenciones:

- «Móvil» = 360 px; «escritorio» = 1280 px.
- Jest no mide píxeles ni ve la pantalla. Donde el fallo es de dibujo (anchos, saltos de línea, área de toque, colores) se prueba lo observable: lo que se le pasa a la librería de gráficas, las clases del elemento o los colores de `global.css`. Lo demás se revisa en el navegador (puerta B).
- Ningún hallazgo agrega botones de guardar o borrar ni estados de carga nuevos: el doble toque, la carga y el arranque en frío no cambian.

## Decisiones

- **D1 — Porcentaje vacío en Seguridad social.** (a) **Recomendada:** no se guarda y se avisa «Escribe un porcentaje en cada campo. Si alguno no aplica, escribe 0.» (en inglés «Enter a percentage in every field. If one does not apply, enter 0.»), también con el interruptor apagado. (b) Guardar como 0 y decirlo en el aviso de guardado. Con (a) se reemplaza CA-RF45-F15 («un campo vacío vale 0»). La base de cotización vacía sigue valiendo 0 (no está en el hallazgo).
- **D2 — Círculos de categoría en modo oscuro.** (a) **Recomendada:** se conservan y se ven al menos tanto como en modo claro. (b) Quitarlos (las pruebas también lo aceptan). Un ícono por categoría queda fuera de este paquete.
- **D3 — Otros objetivos táctiles.** **Recomendada:** solo flechas del calendario, botones ✕ y «Quitar esta fecha». Los días del calendario (36 px) quedan como están: a 360 px las siete columnas miden 42 px.
- **D4 — «Quitar esta fecha».** **Recomendada:** se incluye en los 44 px (hoy depende de `hitSlop`, que no sirve en la web).
- **D5 — Qué símbolos se cambian por íconos.** **Recomendada:** `‹ › ✕ ˄ ˅ ▴ ▾ ✓ 📅`. Las flechas «→» dentro de un texto y los «+»/«−» de los botones con texto se quedan.
- **D6 — Cómo se anuncia el estado en la web.** **Recomendada:** pestañas `aria-selected`, interruptores y opciones de radio `aria-checked`, desplegables `aria-expanded`, botones que se quedan elegidos `aria-pressed` (un botón no admite `aria-selected`) y el enlace de la barra lateral `aria-current="page"`.
- **D7 — Nombre largo de tarjeta en Presupuesto.** **Recomendada:** el nombre sigue en las líneas que necesite y el monto no se parte.
- **D8 — Fechas invertidas en Movimientos.** **Recomendada:** el mismo aviso de Reportes, sin «Reintentar» y sin pedir nada al backend.

---

## 1. Gráficas dentro de su tarjeta

### CA-RF17-39 — Las barras caben en el ancho de su tarjeta

- **Dado** la gráfica de barras en una ventana de escritorio, dentro de una tarjeta que le deja 440 px (o 286 px en móvil)
- **Cuando** la tarjeta se mide (evento de disposición)
- **Entonces** la gráfica con su eje no pasa de ese ancho y lo aprovecha (no queda más de 48 px corta); si el ancho cambia, se ajusta. Antes de medir vale CA-RF17-04.

### CA-RF19-43 — La línea cabe en el ancho de su tarjeta

- Igual que CA-RF17-39 para la gráfica de línea.

### CA-RF17-40 — El valor sobre la barra más alta se lee entero

- **Dado** la gráfica de barras con ingresos mayores que los egresos
- **Cuando** se dibuja
- **Entonces** queda al menos 20 px libres sobre la barra más alta para su valor.

### CA-RF17-41 — El valor sobre la barra se lee entero en cualquier ancho

> Agregado tras el recorrido de QA del #160.

- **Dado** Reportes en móvil (375 px) o en escritorio (1280 px), con ingresos de $12.856.801 o de $1.000.000.356.800
- **Cuando** se dibuja «Ingresos vs egresos»
- **Entonces** el valor sobre la barra se ve completo, sin «…» ni partido, aunque sea más ancho que la barra.

## 2. Fechas invertidas en Movimientos

### CA-RF08-28 — «Desde» posterior a «Hasta» se explica

- **Dado** Movimientos con «Hasta» el 20 de diciembre
- **Cuando** el usuario elige «Desde» el 26 de diciembre
- **Entonces** ve «La fecha Desde no puede ser posterior a la fecha Hasta.», no ve «Reintentar» ni el mensaje de error de carga ni los movimientos anteriores, y no se le pide al backend ese rango. En móvil y en escritorio.

### CA-RF08-29 — Al corregir las fechas vuelve la lista

- **Dado** el aviso de CA-RF08-28
- **Cuando** el usuario corrige las fechas (o deja el mismo día en las dos)
- **Entonces** el aviso desaparece, se pide el rango y se ven sus movimientos.

## 3. Porcentaje vacío en Seguridad social

### CA-RF45-F31 — Un porcentaje vacío se avisa y no se guarda (D1)

- **Dado** el formulario con salud, pensión o ARL vacío
- **Cuando** el usuario toca «Guardar configuración»
- **Entonces** ve el aviso de D1 como alerta, no se llama al backend y lo escrito se conserva; el aviso va antes que los demás y desaparece al editar. Vale con el interruptor apagado. Con «0» escrito sí se guarda.

### CA-RF45-F32 — El aviso se traduce

- **Dado** el dispositivo en inglés
- **Cuando** ocurre CA-RF45-F31
- **Entonces** ve «Enter a percentage in every field. If one does not apply, enter 0.».

## 4. Estados que el lector de pantalla oye en la web (D6)

### CA-RNF06-12 — Los interruptores dicen si están encendidos

- **Dado** un interruptor en la web
- **Cuando** se lee y se toca
- **Entonces** tiene rol de interruptor y `aria-checked` igual a su estado, que cambia al tocarlo.

### CA-RNF06-13 — Las pestañas dicen cuál está elegida

- **Dado** la barra inferior, «Mes | Rango» y las pestañas de «Comparar meses»
- **Entonces** solo la elegida tiene `aria-selected="true"`; las demás `"false"`.

### CA-RNF06-14 — Las opciones de meses del Inicio dicen cuál está marcada

- **Dado** el Inicio en «Rango»
- **Entonces** las opciones de 3, 6 y 12 meses tienen `aria-checked`.

### CA-RNF06-15 — Los botones que se quedan elegidos lo dicen

- **Dado** una opción redondeada, el tipo de la meta, el tipo al editar un movimiento, un método de pago, una categoría y un día del calendario
- **Entonces** la elegida tiene `aria-pressed="true"` y las demás `"false"`.

### CA-RNF06-16 — Los desplegables dicen si están abiertos

- **Dado** los filtros «Desde» y «Hasta», un campo de la hoja de edición y un mes de «Comparar meses» por categoría
- **Entonces** tienen `aria-expanded`, que cambia al tocarlos.

### CA-RNF06-17 — La barra lateral dice en qué sección se está

- **Dado** la web de escritorio en Reportes
- **Entonces** solo el enlace «Reportes» tiene `aria-current="page"`.

## 5. Presupuesto con nombres largos

### CA-RNF05-190 — El monto de una tarjeta no se parte (D7)

- **Dado** «Te falta pagar» en móvil con una tarjeta llamada «Visa Signature Bancolombia Puntos Oro»
- **Entonces** el nombre ocupa el espacio que sobra (`flex-1` o `shrink`) y el monto no se encoge (`shrink-0`), así que no se parte en dos líneas.

### CA-RNF05-193 — Un nombre largo sin espacios se parte y el monto se ve entero

> Agregado tras el recorrido de QA del #160.

- **Dado** Presupuesto a 375 o 1280 px con un nombre de 50 letras seguidas en una tarjeta de «Te falta pagar», en una categoría o en un gasto fijo
- **Cuando** se muestra la fila
- **Entonces** el nombre se parte en las líneas que necesite, dentro de la tarjeta, y el monto se ve completo en la misma fila.

## 6. Objetivos táctiles de 44 px

### CA-RNF06-18 — Flechas del calendario, botones ✕ y «Quitar esta fecha»

- **Dado** el calendario, las hojas de categoría, de edición de un movimiento y de formulario, el encabezado del registro, el aviso de «ya estaba guardado» y «Quitar esta fecha»
- **Entonces** cada uno mide al menos 44 px de alto (y de ancho los de un solo símbolo) por sus propias clases, sin depender de `hitSlop`.

## 7. Rojo de errores y de «Eliminar»

### CA-RNF06-19 — El texto rojo cumple AA

- **Dado** los colores de `global.css` en claro y en oscuro
- **Entonces** el rojo sobre el fondo, sobre las tarjetas y sobre los paneles llega a 4,5:1.

### CA-RNF06-20 — El texto del botón «Eliminar» cumple AA

- **Dado** el botón de peligro en claro y en oscuro, sobre el fondo o sobre una tarjeta
- **Entonces** su texto llega a 4,5:1 contra el rojo del botón.

## 8. Modo oscuro

### CA-RNF05-191 — Las barras de desplazamiento siguen el modo del sistema

- **Dado** la web
- **Entonces** declara `color-scheme` claro y oscuro (en `global.css` o en el HTML), así el navegador pinta oscura la barra de desplazamiento en modo oscuro.

### CA-RNF06-21 — Los círculos de categoría se ven en modo oscuro (D2)

- **Dado** las filas de movimientos, de «Últimos movimientos», de categorías, de métodos de pago y de cuotas
- **Entonces** su círculo se distingue de la tarjeta en oscuro al menos tanto como en claro (o no hay círculo).

## 9. Íconos del juego del proyecto (D5)

### CA-RNF05-192 — Ningún símbolo de texto hace de ícono

- **Dado** las flechas «Volver», de mes y del calendario, los botones ✕, las filas que llevan «›» (tarjetas y préstamos, campos de formulario, «¿Cómo lo pagaste?», perfil en «Más»), la marca de fila elegida, los desplegables y los filtros de fecha
- **Entonces** cada uno muestra un ícono de `components/ui/icon.tsx`, oculto al lector de pantalla, y no los caracteres `‹ › ✕ ˄ ˅ ▴ ▾ ✓ 📅`. Los nombres accesibles no cambian.

### CA-RNF06-22 — El ícono decorativo queda oculto al lector de pantalla también en la web

> Agregado por el issue #167 (modo ligero).

- **Dado** cualquier ícono de `components/ui/icon.tsx`
- **Cuando** se muestra en la web
- **Entonces** el navegador lo recibe con `aria-hidden="true"` y la consola no avisa que una propiedad no se reconoce en un elemento del DOM
- **Y** en iPhone y Android sigue oculto como antes (`accessibilityElementsHidden` e `importantForAccessibility="no-hide-descendants"`)
