# Criterios de aceptación — 22 Un icono por categoría (#170)

RF-10 y RF-11 (categorías), RF-06 (movimientos) y RNF-06 (accesibilidad). Contrato: `coordination/contracts/categorias-icono.md` (manda el Swagger del backend).

Estado: Aprobado (2026-12-30, por el desarrollador), modo ligero.

Cada categoría trae `icon`, una de estas 15 claves: `TAG`, `FOOD`, `TRANSPORT`, `HOME`, `HEALTH`, `SALARY`, `OTHER_EXPENSES`, `OTHER_INCOME`, `PET`, `GIFT`, `EDUCATION`, `TRAVEL`, `CLOTHING`, `PHONE`, `LEISURE`. El frontend dibuja la clave que llega: no la deduce de `systemKey` ni del nombre.

Fuera de alcance: círculos de métodos de pago, detalle de compras con tarjeta, reportes, presupuesto y recomendaciones.

Los estados de carga, error y vacío de estas listas y el doble toque en «Guardar» no cambian: siguen los criterios de `02-categorias-crear.md`, `02-categorias-gestion.md` y `03-movimientos-escritorio.md`. Aquí cambian dos de ellos: el cuerpo al crear lleva nombre, tipo **e icono** (CA-RF10-F23) y al editar se envía solo lo que cambió, nombre o icono (CA-RF11-F14, F15 y F21).

## RF-10 y RF-11 — El icono en las listas de categorías

### CA-RF10-F28 — Paso de categoría del registro (móvil)

- **Dado** el paso «¿Qué tipo de egreso es?», con categorías cuyo `icon` no coincide con su nombre ni con su clave de general
- **Cuando** se cargan
- **Entonces** cada fila muestra el icono de su `icon` en lugar del círculo gris

### CA-RF10-F29 — Formulario de escritorio

- **Dado** el registro de un egreso en escritorio
- **Cuando** se cargan las categorías
- **Entonces** cada una muestra su icono

### CA-RF10-F30 — Edición de un movimiento

- **Dado** la edición de un movimiento
- **Cuando** abro el campo «Categoría»
- **Entonces** cada fila de la lista muestra su icono

### CA-RF11-F22 — Mis categorías

- **Dado** la pantalla «Mis categorías»
- **Cuando** se carga
- **Entonces** cada categoría, propia o general, muestra su icono; las generales siguen sin poderse tocar

### CA-RF10-F31 — Clave desconocida o ausente

- **Dado** una categoría cuyo `icon` no llega, llega `null` o es una clave que la app no conoce
- **Cuando** se muestra en una lista
- **Entonces** lleva el icono de etiqueta (`TAG`) y la pantalla sigue funcionando

## RF-06 — El icono en Movimientos e Inicio

Vale en Movimientos y en «Últimos movimientos» del Inicio.

### CA-RF06-198 — Ingreso: icono en círculo amarillo

- **Dado** un ingreso con categoría
- **Cuando** veo su fila
- **Entonces** dentro del círculo amarillo está el icono de la categoría, con trazo oscuro (#090C11) en tema claro y en oscuro

### CA-RF06-199 — Egreso: icono en círculo gris

- **Dado** un egreso con categoría
- **Cuando** veo su fila
- **Entonces** dentro del círculo gris está el icono de la categoría, oscuro en tema claro y blanco en tema oscuro

### CA-RF06-200 — Pago de tarjeta

- **Dado** un pago de tarjeta (no tiene categoría)
- **Cuando** veo su fila
- **Entonces** lleva el icono de tarjetas

### CA-RF06-201 — Otro movimiento sin categoría

- **Dado** dinero recibido (sin categoría)
- **Cuando** veo su fila
- **Entonces** lleva el icono de etiqueta

### CA-RF06-202 — Clave desconocida o ausente en un movimiento

- **Dado** un movimiento cuya categoría llega sin `icon` o con una clave desconocida (backend sin actualizar)
- **Cuando** veo su fila
- **Entonces** lleva el icono de etiqueta y se siguen viendo su título y su monto

## RF-10 — Elegir el icono al crear una categoría

### CA-RF10-F32 — Las 15 opciones, con etiqueta elegida

- **Dado** la hoja «Nueva categoría»
- **Cuando** se abre
- **Entonces** veo las 15 opciones, cada una con su dibujo, y está elegida solo la de etiqueta

### CA-RF10-F33 — La elegida se ve y se anuncia

- **Dado** la hoja «Nueva categoría»
- **Cuando** toco otra opción
- **Entonces** solo esa queda elegida: fondo amarillo, borde oscuro, dibujo oscuro (en claro y en oscuro) y se anuncia como seleccionada

### CA-RF10-F34 — Se envía el icono

- **Dado** un nombre escrito
- **Cuando** toco «Guardar», con o sin haber elegido icono
- **Entonces** se envían nombre, tipo e `icon` (`TAG` si no elegí otro)

### CA-RF10-F35 — Fallo y reintento

- **Dado** que guardar falló (sin conexión o el backend arrancando)
- **Cuando** vuelvo a tocar «Guardar»
- **Entonces** el icono elegido se conserva y va la misma clave de idempotencia; si cambié el icono, va una clave nueva

### CA-RF10-F36 — Mientras guarda

- **Dado** que se está guardando
- **Cuando** toco otra opción
- **Entonces** la elegida no cambia

### CA-RF10-F37 — La categoría creada aparece con su icono

- **Dado** el selector de categorías
- **Cuando** creo una con un icono
- **Entonces** su fila nueva muestra ese icono

## RF-11 — Cambiar el icono de una categoría propia

### CA-RF11-F23 — El selector muestra el actual

- **Dado** una categoría propia
- **Cuando** abro «Editar categoría»
- **Entonces** está elegido su icono (etiqueta si no llega o no se conoce)

### CA-RF11-F24 — Se envía lo que cambió

- **Dado** la hoja «Editar categoría»
- **Cuando** cambio el icono, el nombre o ambos y toco «Guardar»
- **Entonces** se envía un PATCH con lo que cambió (el icono como `icon`); si vuelvo a dejar el actual, no se envía nada

### CA-RF11-F25 — La lista muestra el icono nuevo

- **Dado** que cambié el icono de una categoría en «Mis categorías»
- **Cuando** se guarda
- **Entonces** su fila muestra el icono nuevo

### CA-RF11-F26 — Fallo al cambiar el icono

- **Dado** que guardar el cambio de icono falló
- **Cuando** veo la hoja
- **Entonces** sigue abierta con el aviso y el icono elegido, y puedo reintentar

### CA-RF11-F27 — Contrato del adaptador

- **Dado** un cambio de nombre, de icono o de ambos
- **Cuando** se envía `PATCH /categories/:id`
- **Entonces** el cuerpo lleva solo esos campos

## RNF-06 y RF-47 — Accesibilidad e idiomas

### CA-RNF06-23 — Nombre accesible y área táctil

- **Dado** el selector de iconos con la app en español
- **Cuando** lo recorro
- **Entonces** las opciones se llaman, en este orden de claves: etiqueta, comida, transporte, hogar, salud, dinero, puntos, signo más, mascotas, regalo, estudio, viajes, ropa, teléfono y ocio; cada una mide al menos 44 × 44

### CA-RF47-87 — Nombres en inglés

- **Dado** el selector de iconos con la app en inglés
- **Cuando** lo recorro
- **Entonces** las opciones se llaman: tag, food, transport, home, health, money, dots, plus sign, pets, gift, study, travel, clothing, phone y leisure

## Decisiones (aprobadas el 2026-12-30)

- **D1** — Las demás pantallas que usan la misma lista de categorías (compra con tarjeta, obligación del presupuesto, ingreso recurrente) también muestran los iconos.
- **D2** — Al editar se envía solo lo que cambió; sin cambios no se envía nada.
- **D3** — Cada opción del selector es un botón con estado «seleccionado» (como las demás listas de la app).
- **D4** — Los nombres en inglés de CA-RF47-87.
- **D5** — Sobre el círculo gris el trazo es el color del texto principal.
- **D6** — Si una categoría propia llega sin `icon` reconocible, cambiarle solo el nombre no envía `icon`.
