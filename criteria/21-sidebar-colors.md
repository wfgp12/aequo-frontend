# Criterios de aceptación — 21 Colores y estados de la barra lateral de escritorio (#169)

RNF-05 (interfaz de escritorio) y RNF-06 (contraste AA y foco visible), sobre la barra lateral de `03-navegacion.md`.

Estado: Aprobado (2026-12-30, por el desarrollador), con las decisiones D1 a D4. Ese mismo día pidió «− Egreso» relleno amarillo (D5). Issue #169, modo ligero.

Alcance: solo la barra lateral de escritorio. Fuera: la barra inferior del móvil, la hoja «Más» y los estados de filas, pestañas y demás botones de la app. No cambia qué hay en la barra ni qué hace cada control (CA-RNF05-24 a 33 y 51 a 54 siguen igual). No hay estados de carga, error ni vacío nuevos: es solo apariencia.

Todos los criterios valen **igual en tema claro y en tema oscuro**, y los colores salen solo del tema (ningún color suelto en el componente).

«Controles de la barra»: las diez secciones, «+ Ingreso», «− Egreso», la fila del usuario («Ver perfil») y «Cerrar sesión».

## RNF-05 y RNF-06 — Barra lateral oscura

### CA-RNF05-195 — Fondo grafito con textos e íconos blancos

- **Dado** la app en escritorio con una sesión activa
- **Cuando** miro la barra lateral sin tocar nada
- **Entonces** su fondo es #262B32; el logo, los nombres y los íconos de las secciones que no estoy viendo, el nombre del usuario, «Ver perfil» y «Cerrar sesión» son blancos

### CA-RNF05-196 — La pantalla actual va en amarillo

- **Dado** la app en escritorio en una sección, por ejemplo Reportes
- **Cuando** miro la barra lateral
- **Entonces** entre las secciones solo esa tiene fondo #FFD300, con su texto y su ícono en #090C11 (el otro amarillo de la barra es «− Egreso», CA-RNF05-197)

### CA-RNF05-197 — «+ Ingreso» y «− Egreso» se distinguen

- **Dado** la barra lateral
- **Cuando** miro los dos botones de registro
- **Entonces** «+ Ingreso» está relleno de blanco con texto #090C11, y «− Egreso» relleno de amarillo #FFD300 con texto #090C11

### CA-RNF05-198 — Cursor encima

- **Dado** la barra lateral en la web
- **Cuando** paso el cursor sobre una sección que no estoy viendo, «Ver perfil» o «Cerrar sesión»
- **Entonces** su fondo se ve gris, algo más claro que la barra, y su texto se sigue leyendo (4,5:1)

### CA-RNF05-199 — Pulsado

- **Dado** la barra lateral
- **Cuando** mantengo pulsado uno de los controles de CA-RNF05-198
- **Entonces** su fondo se ve un poco más claro que con el cursor encima y su texto se sigue leyendo (4,5:1)

### CA-RNF05-200 — Foco de teclado

- **Dado** la barra lateral en la web
- **Cuando** llego con el teclado a un control de la barra que no sea amarillo (los amarillos son CA-RNF05-203)
- **Entonces** lo rodea un borde amarillo (#FFD300), que no está cuando no tiene el foco, y su texto se sigue leyendo

### CA-RNF05-201 — La pantalla actual no cambia con el cursor ni al pulsarla

- **Dado** la entrada de la pantalla actual
- **Cuando** paso el cursor sobre ella o la pulso
- **Entonces** sigue amarilla con su texto en #090C11

### CA-RNF05-202 — «+ Ingreso» con el cursor encima y pulsado

- **Dado** el botón «+ Ingreso», blanco relleno
- **Cuando** paso el cursor sobre él o lo pulso
- **Entonces** su fondo cambia a un tono todavía claro y su texto se sigue leyendo (4,5:1)

### CA-RNF05-203 — Foco de teclado en los controles amarillos

- **Dado** la entrada de la pantalla actual o «− Egreso», que son amarillos
- **Cuando** llego con el teclado a cualquiera de los dos
- **Entonces** lo rodea un borde blanco, no amarillo, que no está cuando no tiene el foco; sigue amarillo y su texto en #090C11

### CA-RNF05-204 — «− Egreso» con el cursor encima y pulsado

- **Dado** el botón «− Egreso», amarillo relleno
- **Cuando** paso el cursor sobre él o lo pulso
- **Entonces** su fondo es el mismo amarillo un poco atenuado y su texto se sigue leyendo (4,5:1)

## Decisiones (aprobadas por el desarrollador, 2026-12-30)

- **D1** — Foco en la entrada actual: borde blanco (ver CA-RNF05-203).
- **D2** — «+ Ingreso» al pasar el cursor y pulsar: gris muy claro (ver CA-RNF05-202).
- **D3** — La entrada actual no cambia con el cursor ni al pulsar (ver CA-RNF05-201).
- **D4** — Los estados valen para todos los controles de la barra, también «− Egreso» (con sus colores, D5), «Ver perfil» y «Cerrar sesión». «Demás botones», fuera de alcance, son los de fuera de la barra.
- **D5** — «− Egreso» va relleno amarillo (token `primary`) con texto #090C11 (`primary-foreground`), en claro y en oscuro. Con el cursor o pulsado, el mismo amarillo atenuado (opacidad del token); con foco de teclado, borde blanco (ver CA-RNF05-197, 203 y 204).
