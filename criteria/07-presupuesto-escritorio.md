# Criterios de aceptación — Escritorio de Presupuesto (dos paneles y formulario lateral) · issue #116

Estado: Aprobado (2026-12-23, por delegación del desarrollador en el arquitecto). Paquete #116, modo ligero.

Cumple RNF-05 (la misma interfaz en web de escritorio, Android e iOS) y RNF-04 (lenguaje cotidiano). Diseño: Figma «Aequo — Design System», marcos «Presupuesto — Escritorio (real, 2 columnas)» (141:432) y «Presupuesto — Panel lateral: agregar/editar gasto fijo» (170:1240); capturas en `docs/ui/figma/budget-desktop-141-432.jpg` y `budget-desktop-panel-170-1240.jpg`.

**Numeración:** serie CA-RNF05, desde el 98 (92 a 97: Préstamos).

Hoy «Presupuesto» es una columna de móvil: el selector de mes bajo el título, «Te falta pagar», los gastos fijos con «+ Agregar gasto fijo», las categorías y «Editar límites por categoría →». Agregar o editar un gasto fijo abre una hoja modal. El contenido y el comportamiento (`07-budgets.md`, CA-RF40 y CA-RF42) **no cambian**: aquí solo se dice dónde se ve cada cosa en escritorio.

## Decisiones (tomadas por el arquitecto, por delegación, el 2026-12-23)

- **D1 — Decidido.** Escritorio = ancho de 768 px o más. En móvil la pantalla queda como hoy (se cubre con pruebas de no regresión).
- **D2 — Decidido.** Cabecera: el título «Presupuesto» y el selector de mes (el de siempre, con «Mes anterior» y «Mes siguiente») van en la misma fila, no sobre la lista.
- **D3 — Decidido.** Dos paneles lado a lado. El izquierdo, «Gastos fijos»: arriba «Te falta pagar» (el bloque de hoy), luego una fila por gasto fijo con su estado («Pagado» o «Estimado · pendiente») y su monto, y el botón «+ Agregar gasto fijo». El derecho, «Gastos variables» (texto nuevo): una fila por categoría con «gastado / límite» y el enlace «Editar límites por categoría →», que sigue yendo a `/budget-limits` con el mes.
- **D4 — Decidido.** Tocar «+ Agregar gasto fijo» o una fila abre el formulario «Gasto fijo» como panel lateral a la derecha, no modal, con un botón «Cerrar» (✕). En escritorio no hay hoja modal. En móvil sigue la hoja de hoy.
- **D5 — Decidido.** Estados en escritorio: cargando (los indicadores de hoy), vacío (sin gastos fijos: queda el botón de agregar y ninguna fila) y error con «Reintentar» (cada fuente por separado, como hoy). No se muestran datos que la API no entrega.
- **D6 — Decidido (fuera de alcance).** `/budget-limits` en escritorio, el pago del gasto fijo y cualquier cambio de los textos existentes. Tampoco se prueban medidas ni colores.

## Escritorio

### CA-RNF05-98 — Se ve la cabecera con el mes y los dos paneles, sin ventana modal

- **Dado** una sesión activa, en escritorio (1280 px), en diciembre de 2026 y con gastos fijos y categorías
- **Cuando** el usuario abre «Presupuesto»
- **Entonces** ve, en este orden, el título «Presupuesto» y el mes «diciembre 2026»; después el panel «Gastos fijos» con «Te falta pagar», las filas «Arriendo» (Pagado, $ 900.000), «Energía» (Estimado · pendiente, $ 120.000) y «Agua» (Estimado · pendiente, $ 60.000) y el botón «+ Agregar gasto fijo»; y por último el panel «Gastos variables» con la fila «Alimentación» y su «$ 620.000 / $ 600.000», la de «Transporte» y «Editar límites por categoría →».
- **Y** no hay ninguna ventana modal ni formulario abierto, y los botones «Mes anterior» y «Mes siguiente» están a la vista.

### CA-RNF05-99 — Cambiar de mes en la cabecera pide ese mes

- **Dado** el Presupuesto en escritorio
- **Cuando** el usuario toca «Mes anterior»
- **Entonces** ve «noviembre 2026» y se piden el resumen y los gastos fijos de `2026-11`.

### CA-RNF05-100 — «Editar límites por categoría →» lleva a los límites del mes

- **Dado** el Presupuesto en escritorio, en un mes con categorías
- **Cuando** el usuario toca «Editar límites por categoría»
- **Entonces** se navega a `/budget-limits` con el mes que se ve.

### CA-RNF05-101 — Tocar un gasto fijo abre su formulario como panel lateral

- **Dado** la lista de gastos fijos en escritorio
- **Cuando** el usuario toca la fila «Energía»
- **Entonces** ve el panel «Gasto fijo» con el nombre «Energía» y el valor ya escritos, los botones «Guardar», «Quitar de este mes» y «Cerrar», y la lista sigue a la vista; no se abre ninguna ventana modal.

### CA-RNF05-102 — «+ Agregar gasto fijo» abre el formulario vacío, y «Cerrar» lo oculta sin guardar

- **Dado** la lista en escritorio
- **Cuando** el usuario toca «+ Agregar gasto fijo»
- **Entonces** ve el panel «Gasto fijo» con el nombre y el valor vacíos y los botones «Guardar» y «Cerrar», sin ventana modal y sin «Quitar de este mes».
- **Y** al escribir algo y tocar «Cerrar», el panel desaparece, no se llamó al backend para guardar y, al abrirlo de nuevo, está vacío.

### CA-RNF05-103 — Guardar un gasto nuevo envía lo mismo que hoy, cierra el panel y recarga

- **Dado** el panel «Gasto fijo» abierto con el nombre «Internet», la categoría «Servicios» y el valor 80000, en noviembre de 2026
- **Cuando** el usuario toca «Guardar»
- **Entonces** se envía una sola creación con la categoría, el mes que se ve, la descripción «Internet», el valor 80000 y una clave UUID, el panel se cierra y la lista y el resumen se vuelven a pedir para ese mes.

### CA-RNF05-104 — Si guardar falla, el panel sigue abierto con el aviso

- **Dado** el panel «Gasto fijo» abierto y lleno
- **Cuando** el usuario toca «Guardar» y el backend responde un error
- **Entonces** ve «No pudimos guardar tu gasto fijo. Revisa los datos e inténtalo de nuevo.», el panel sigue abierto con lo escrito y se puede intentar de nuevo.

### CA-RNF05-105 — Los estados de carga, vacío y error se ven también en escritorio

- **Dado** el Presupuesto en escritorio
- **Cuando** los datos están cargando, el mes no tiene gastos fijos, o falla una fuente
- **Entonces**
  - cargando: se ven el título, el mes y los indicadores «Cargando tu presupuesto» y «Cargando tus gastos fijos», sin cifras, filas ni botón de agregar;
  - sin gastos fijos: no hay filas de gastos fijos y sí el botón «+ Agregar gasto fijo» (y el resumen sigue a la vista);
  - si falla el resumen: se ven los gastos fijos y un aviso con «Reintentar» que vuelve a pedir solo el resumen y, al lograrlo, muestra «Te falta pagar»;
  - si fallan los gastos fijos: se ve el resumen y un aviso con «Reintentar» que vuelve a pedir solo los gastos fijos y muestra las filas.

## Móvil: no cambia

### CA-RNF05-106 — En móvil, el formulario sigue siendo una hoja modal y las categorías van bajo los gastos fijos

- **Dado** el Presupuesto en móvil (360 px)
- **Cuando** el usuario lo ve y toca «+ Agregar gasto fijo», o una fila de gasto fijo
- **Entonces** se abre la hoja modal «Gasto fijo» (con «Volver», no «Cerrar»); «Por categoría» va después de los gastos fijos y no aparece el título «Gastos variables».

## Fuera de alcance de estas pruebas (los revisa la puerta B)

Las medidas (que título y mes estén en la misma fila, los dos paneles lado a lado y el formulario a la derecha), el fondo gris de los paneles, los colores y lo dicho en D6.
