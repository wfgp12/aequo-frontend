# Criterios de aceptación — Escritorio de Movimientos (lista + panel de detalle) · issue #108

Estado: Aprobado (2026-12-23, por delegación del desarrollador en el arquitecto). Paquete #108, modo ligero.

Cumple RNF-05 (la misma interfaz en web de escritorio, Android e iOS) y RNF-04 (lenguaje cotidiano). Diseño: Figma «Aequo — Design System», marco «Movimientos — Escritorio (real, tabla + panel lateral)» (83:214; captura en `docs/ui/figma/transactions-desktop-83-214.png`).

**Numeración:** los CA-RNF05-01 a 54 los usan `03-navegacion.md` (navegación e íconos), y el CA-RNF05-55 a 58 los reserva la flecha de volver (#99); estos criterios empiezan en el **CA-RNF05-59**.

Hoy la pantalla de Movimientos es una columna de móvil de 420 px y, al tocar un movimiento, se abre la hoja «Editar movimiento» (una ventana modal). En escritorio se aprovecha el ancho: la lista a la izquierda y un panel de detalle a la derecha.

## Decisiones (tomadas por el arquitecto, por delegación, el 2026-12-23)

- **D1 — Decidido.** En escritorio (ancho de 768 px o más, como el resto de la app) la pantalla ocupa el ancho del contenido, no la columna de 420 px: el título «Movimientos» y los filtros «Desde» y «Hasta» van en la misma fila; debajo, la lista agrupada por día a la izquierda y el panel de detalle a la derecha. En móvil nada cambia (columna, hoja modal y flecha de volver).
- **D2 — Decidido.** En escritorio, tocar un movimiento editable **no** abre la ventana modal: muestra a la derecha el panel «Detalle del movimiento» (en inglés «Transaction detail»; texto nuevo, clave `transactionDetail`) con el importe y los campos de la edición ya existente (categoría, método de pago, fecha y descripción), «Guardar cambios», «Eliminar movimiento» y un botón «Cerrar» que oculta el panel. Sin selección no hay panel y la lista ocupa el ancho disponible. El panel lleva «Detalle del movimiento» como su título (no «Editar movimiento»).
- **D3 — Decidido.** Todo el comportamiento de edición ya existente (CA-RF08) se conserva en el panel: guardar solo lo que cambió, validaciones, avisos de error, recurso eliminado, aviso de la tarjeta de crédito. «Eliminar movimiento» sigue pidiendo confirmación con el mismo diálogo «¿Eliminar este movimiento?» (ese sí es modal). Tras guardar o eliminar, el panel se cierra y la lista se recarga, igual que hoy con la hoja.
- **D4 — Decidido.** Los movimientos que no se pueden editar (dinero recibido, pagos y abonos) siguen sin abrir nada, también en escritorio.
- **D5 — Decidido.** Los estados de la lista (cargando, vacío, error con «Reintentar», «Cargando más…») no cambian y también se ven en escritorio.
- **D6 — Decidido.** El panel no es un diálogo modal (no tapa ni bloquea la lista) y los nombres accesibles de sus campos y botones son los mismos que los de la hoja.

> No se prueba el tipo (Ingreso / Egreso) del panel: la decisión no dice si el panel lo conserva; queda como en la hoja existente, a criterio del implementador, y no lo fija ninguna prueba.

## Escritorio

### CA-RNF05-59 — Sin selección se ve la lista y no hay panel

- **Dado** una sesión activa, en escritorio (1280 px), con movimientos
- **Cuando** el usuario abre Movimientos
- **Entonces** ve el título «Movimientos», los filtros «Desde» y «Hasta», los movimientos agrupados por día con su importe, y no ve «Detalle del movimiento» ni ninguna ventana modal.

### CA-RNF05-60 — Tocar un movimiento muestra el panel de detalle, sin ventana modal

- **Dado** la lista en escritorio
- **Cuando** el usuario toca un movimiento editable («Almuerzo», egreso de $ 45.000, 17/09/2026, Alimentación, tarjeta débito)
- **Entonces** ve a la derecha «Detalle del movimiento» con su importe ($ 45.000), la categoría «Alimentación», el método «Tarjeta débito», la fecha «17/09/2026» y la descripción «Almuerzo», y los botones «Guardar cambios», «Eliminar movimiento» y «Cerrar»; la lista sigue visible; no se abre ninguna ventana modal y no aparece el título «Editar movimiento».

### CA-RNF05-61 — Tocar otro movimiento cambia el panel

- **Dado** el panel abierto con un movimiento
- **Cuando** el usuario toca otro movimiento editable («Transporte», $ 12.000)
- **Entonces** el panel muestra los datos del segundo ($ 12.000, «Transporte», «Efectivo») y ya no los del primero.

### CA-RNF05-62 — «Cerrar» oculta el panel sin guardar nada

- **Dado** el panel abierto y un cambio escrito en el importe
- **Cuando** el usuario toca «Cerrar»
- **Entonces** el panel desaparece, la lista sigue igual y no se llamó al backend para guardar ni para eliminar.

### CA-RNF05-63 — Guardar envía lo mismo que hoy, cierra el panel y recarga la lista

- **Dado** el panel abierto
- **Cuando** el usuario cambia el importe a $ 50.000 y toca «Guardar cambios»
- **Entonces** se envía solo lo que cambió (`amount: 50000`) para ese movimiento, el panel se cierra y la lista muestra «− $ 50.000» sin duplicar el movimiento ni dejar el importe viejo.

### CA-RNF05-64 — Si guardar falla, el panel sigue abierto con un aviso en lenguaje llano

- **Dado** el panel abierto, y que el backend no responde (sin conexión)
- **Cuando** el usuario cambia el importe y toca «Guardar cambios»
- **Entonces** ve «No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.» como aviso, el panel sigue abierto con lo que escribió y se puede intentar de nuevo.

### CA-RNF05-65 — Eliminar pide confirmación; al confirmar, cierra el panel y recarga

- **Dado** el panel abierto
- **Cuando** el usuario toca «Eliminar movimiento»
- **Entonces** aparece el diálogo «¿Eliminar este movimiento?» y todavía no se elimina nada.
- **Y** si toca «Cancelar», el diálogo se cierra, el panel sigue abierto y no se elimina nada.
- **Y** si toca «Eliminar» en el diálogo, se elimina ese movimiento, el panel y el diálogo se cierran y la lista ya no muestra el movimiento.

### CA-RNF05-66 — Un movimiento que no se puede editar no abre nada

- **Dado** la lista con un pago de tarjeta (no editable)
- **Cuando** el usuario lo toca
- **Entonces** no aparece «Detalle del movimiento» ni ninguna ventana modal.

### CA-RNF05-67 — Los estados de la lista se ven también en escritorio

- **Dado** la pantalla en escritorio
- **Cuando** los movimientos están cargando, no hay ninguno en el periodo, o la consulta falla (sin conexión)
- **Entonces** ve, respectivamente, «Cargando tus movimientos» (el indicador de carga), «No hay movimientos en este periodo.», o el aviso «No pudimos cargar tus movimientos…» / de conexión con el botón «Reintentar», que vuelve a consultar y muestra la lista; en ningún caso aparece el panel.

## Móvil: no cambia

### CA-RNF05-68 — En móvil, tocar un movimiento sigue abriendo la hoja modal

- **Dado** la lista en móvil (360 px)
- **Cuando** el usuario toca un movimiento editable
- **Entonces** se abre la hoja «Editar movimiento» (una ventana modal con «Guardar cambios» y «Eliminar movimiento») y no aparece «Detalle del movimiento».

## Idioma

### CA-RNF05-69 — El panel sale en inglés cuando el dispositivo está en inglés

- **Dado** el dispositivo en inglés y la lista en escritorio
- **Cuando** el usuario toca un movimiento editable
- **Entonces** el panel se titula «Transaction detail» y no queda su título en español.

## Fuera de alcance de estas pruebas (los revisa la puerta B)

Las medidas exactas en píxeles (ancho de la lista y del panel, que el título y los filtros estén en la misma fila), los colores, la carga progresiva en sí (ya cubierta en CA-RF06) y que la ventana de escritorio no tape la barra lateral.
