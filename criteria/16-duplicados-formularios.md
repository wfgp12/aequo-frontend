# Criterios de aceptación — 16. No duplicar en los demás formularios que guardan dinero (issue #148)

Estado: Aprobado (2026-12-26). D1 a D5 (al final) quedaron resueltas con la opción recomendada, incluidos CA-RF06-166 y los límites conocidos.

Lleva a los demás formularios el comportamiento de ingreso y egreso (`14-borrador-registro.md`, secciones 5 y 7 a 9). La diferencia: aquí **no hay borrador**. No se guarda nada de lo escrito; la clave y el aviso se recuerdan solo en memoria (D1).

## Formularios

| Nombre aquí | Formulario | Crea con | `Idempotency-Key` | La clave y el aviso se recuerdan |
|---|---|---|---|---|
| **Préstamo** | «Préstamo recibido» | `POST /debts/loans` | sí | uno |
| **Avance** | «Avance en efectivo» | `POST /cards/:cardId/cash-advances` | sí | uno |
| **Abono** | hoja «Pago de deuda» | `POST /debts/:debtId/payments` | sí | por deuda |
| **Pago de tarjeta** | hoja «Nuevo pago» | `POST /cards/:cardId/payments` | sí | por tarjeta |
| **Pago de gasto fijo** | «Registrar pago ahora» | `POST /fixed-obligations/:id/payment` con `expense` | sí | por gasto fijo |
| **Recurrente** | hoja «Ingreso recurrente», uno nuevo | `POST /recurring-incomes` | sí | uno |
| **Cargo fijo** (D4) | hoja de cargo fijo, uno nuevo | `POST /cards/:cardId/charges` | sí | por tarjeta |
| **Gasto fijo nuevo** (D4) | hoja «Gasto fijo», uno nuevo | `POST /fixed-obligations` | sí | uno |

**Todos** = los ocho (sin D4, los seis primeros).

**Todas las hojas** (solo para el bloqueo mientras guardan) = Todos y además, según D4: tarjeta, cargo fijo y gasto fijo al editar, ingreso recurrente al editar, ahorro del mes, categoría (crear y editar), meta de ahorro, límite de presupuesto, edición de movimiento, aportes y los diálogos de confirmar eliminar.

**Fuera de la regla de la clave:** los aportes de seguridad social (no hay `POST`: solo `PUT /contributions/settings`), las ediciones (`PUT`/`PATCH`) y crear tarjeta, meta o categoría (el servidor ya impide repetirlas por nombre o por mes).

**Envío sin confirmar:** sin respuesta, sin conexión, error 5xx o 409 `IDEMPOTENCY_IN_PROGRESS`.

**Rechazo claro:** cualquier otra respuesta 4xx (400, 401, 404, 409 de negocio, 422 de validación), salvo 422 `IDEMPOTENCY_KEY_REUSED`.

**Aviso de posible guardado:** «Puede que ya se haya guardado. Revisa Movimientos antes de guardar.» (en inglés: "It may already be saved. Check Transactions before saving."). En los formularios de CA-RF06-157 cambia.

## Criterios que sustituye o cambia

En estos, «si cambia algo, clave nueva» pasa a valer solo sin envíos sin confirmar, y el 422 de clave ocupada deja de mostrar el texto general:

| Archivo | Criterios | Qué deja de valer |
|---|---|---|
| `05-compra-con-tarjeta.md` | CA-RF28-F12, F13 | texto general ante 422 de clave ocupada; cambiar algo da clave nueva |
| `06-prestamos.md` | CA-RF34-F20 (tabla), F21 | lo mismo |
| `06-abonos.md` | CA-RF37-F17 (tabla), F19 | lo mismo |
| `06-abonos.md` | CA-RF37-F26 | vale **solo sin envíos sin confirmar** |
| `06-abonos.md` | CA-RF37-F18, sus pruebas «cerrar no vuelve a pedir nada» | tras un envío sin confirmar, cerrar sí vuelve a pedir (CA-RF06-158) |
| `05-pago-de-tarjeta.md` | CA-RF32-F20, F23 | lo mismo que Avance |
| `07-budgets.md` | CA-RF40-F17, F18 (tabla), solo «Registrar pago ahora» | lo mismo |
| `07-income-contributions.md` | CA-RF44-F30, F31 (tabla) | lo mismo |
| `05-tarjetas-pantallas.md` (D4) | CA-RF29-F29, F30, solo al crear | lo mismo |
| `07-budgets.md` (D4) | CA-RF40-F07, F08 (tabla), solo al crear | lo mismo |
| `08-codigos-de-error.md` | CA-RNF04-08, para Todos | texto general ante 422 de clave ocupada |

Un 422 **sin** `code` sigue como hoy.

---

## RF-06 — No duplicar (clave de idempotencia)

### CA-RF06-148 — Cambiar un dato no cambia la clave

Aplica a: Todos.

- **Dado** un envío sin confirmar de hace menos de 23 horas
- **Cuando** cambio cualquier dato y guardo (también la tarjeta del avance o el acreedor del préstamo)
- **Entonces** se envían los datos nuevos con **la misma clave**.
- **Y** si el servidor lo guarda, veo la confirmación de siempre (o la hoja se cierra) con los datos nuevos.

### CA-RF06-149 — Reintentar sin cambios no duplica

Aplica a: Todos.

- **Dado** un envío sin confirmar
- **Cuando** guardo sin cambiar nada y el servidor responde con éxito, también si dice que ya estaba guardado
- **Entonces** fue la misma clave con los mismos datos, y veo lo mismo que en un guardado normal.

### CA-RF06-150 — Al quedar sin confirmar, aviso enseguida

Aplica a: Todos.

- **Dado** el formulario listo para guardar
- **Cuando** el envío queda sin confirmar (incluido el arranque del servidor que no llega a responder)
- **Entonces** veo el mensaje de error de siempre y, junto a él, encima del botón «Guardar», el aviso de posible guardado.
- **Y** el aviso está **una sola vez** en pantalla y se anuncia como alerta.
- **Y** no se quita al cambiar un campo o de paso, ni con un rechazo claro posterior.

> Reemplazado en parte por CA-RF06-232 y 236 (criteria/26-save-feedback.md): el mensaje de error va en la ventana de fallo; el aviso de posible guardado sigue encima de «Guardar».

### CA-RF06-151 — Si la clave está ocupada, aviso y nada de error genérico

Aplica a: Todos.

- **Dado** el formulario listo para guardar
- **Cuando** el servidor responde 422 `IDEMPOTENCY_KEY_REUSED`
- **Entonces** veo el aviso de posible guardado encima de «Guardar», una sola vez y anunciado como alerta, y ningún mensaje de error genérico.
- **Y** si antes estaba arriba del formulario (CA-RF06-159), ahora está solo encima de «Guardar»: se nota que el toque tuvo respuesta.
- **Y** no se envía nada solo, y lo escrito se conserva.

### CA-RF06-152 — Guardar otra vez, ya avisado, crea uno nuevo

Aplica a: Todos.

- **Dado** el aviso mostrado por ese 422, también si cerré y volví a abrir el formulario
- **Cuando** toco «Guardar» otra vez
- **Entonces** se envía una sola vez lo que está en pantalla, con una clave **nueva**.

### CA-RF06-153 — Tras un rechazo claro, sin aviso y con clave nueva

Aplica a: Todos.

- **Dado** que mis únicos envíos fueron un rechazo claro
- **Cuando** cambio un dato y guardo
- **Entonces** la clave es otra y no veo el aviso de posible guardado.

### CA-RF06-154 — Tras un envío sin confirmar, ningún rechazo claro suelta la clave

Aplica a: Todos.

- **Dado** un envío sin confirmar y un intento posterior con un rechazo claro (por ejemplo, «el abono supera lo que debes», deuda saldada o un 400)
- **Cuando** guardo otra vez, haya cambiado datos o no
- **Entonces** va la misma clave y el aviso sigue.

### CA-RF06-155 — Pasadas 23 horas no se reutiliza la clave

Aplica a: Todos.

- **Dado** un envío sin confirmar cuyo **primer** envío con esa clave fue hace 23 horas o más (los reintentos no reinician la cuenta), con el aviso a la vista
- **Cuando** toco «Guardar»
- **Entonces** se envía una sola vez, con una clave nueva.

### CA-RF06-156 — Ir a revisar en Movimientos

Aplica a: Préstamo, Avance, Abono, Pago de tarjeta y Pago de gasto fijo.

- **Dado** el aviso de posible guardado
- **Cuando** toco «Ver Movimientos»
- **Entonces** el formulario se cierra y voy a Movimientos, que se pide de nuevo al servidor, sin enviar nada.
- **Y** la clave y el aviso se conservan para cuando vuelva a ese formulario (D1).
- **Y** el enlace se anuncia como enlace, mide al menos 44×44, dos toques navegan una sola vez y mientras se guarda está deshabilitado.

### CA-RF06-157 — Cuando no crea un movimiento, se revisa su lista

Aplica a: Recurrente, Cargo fijo y Gasto fijo nuevo.

- **Dado** un envío sin confirmar o un 422 de clave ocupada
- **Cuando** veo el aviso
- **Entonces** dice «Puede que ya se haya guardado. Revisa … antes de guardar.», sin enlace («Volver» regresa a la lista), con:

| Formulario | Español | Inglés |
|---|---|---|
| Recurrente | tus ingresos recurrentes | "Check your recurring income before saving." |
| Cargo fijo | tus cargos fijos | "Check your fixed charges before saving." |
| Gasto fijo nuevo | tus gastos fijos | "Check your fixed expenses before saving." |

### CA-RF06-158 — Al salir o cambiar de panel, lo de abajo se actualiza

Aplica a: Todos.

- **Dado** un envío sin confirmar
- **Cuando** cierro el formulario, o en escritorio cambio de panel sin cerrarlo (toco otro gasto, otro ingreso, otro cargo o «agregar»)
- **Entonces** la pantalla de abajo (préstamos, tarjetas, deuda, detalle de la tarjeta, presupuesto o lista) vuelve a pedir sus datos.

### CA-RF06-159 — Cerrar no olvida un envío sin confirmar

Aplica a: Todos.

- **Dado** un envío sin confirmar
- **Cuando** cierro el formulario (o cambio de panel, o voy a Movimientos) y vuelvo a abrir **el mismo formulario del mismo recurso**, sin haber cerrado la app
- **Entonces** veo el aviso arriba del formulario, bajo el título, antes de poder guardar, y el siguiente «Guardar» sale con la misma clave (si no pasaron 23 horas ni hubo un 422).
- **Y** los campos empiezan como en un formulario nuevo.
- **Y** otra deuda, tarjeta o gasto fijo no muestra ese aviso ni usa esa clave.

### CA-RF06-166 — Cuándo se olvidan la clave y el aviso

Aplica a: Todos.

- **Dado** una clave y un aviso recordados
- **Cuando** guardo con éxito, o cierro sesión a propósito
- **Entonces** se olvidan: al abrir otra vez no hay aviso y la clave es nueva, aunque los datos sean iguales.
- **Y** si la sesión vence y vuelve a entrar la misma persona, se conservan; otra persona nunca ve el aviso ni usa la clave.
- **Y** no se escribe nada en el dispositivo.

### CA-RF06-165 — Ingreso recurrente con el día de hoy

Aplica a: Recurrente (diálogo «Hoy es el día de este ingreso», CA-RF44-F29).

- **Dado** un ingreso nuevo cuyo día es hoy y el diálogo a la vista
- **Cuando** toco «Guardar igual» dos veces seguidas
- **Entonces** hay una sola solicitud, con una sola clave.
- **Y** al reintentar tras un envío sin confirmar, tras el 422 y pasadas 23 horas, «Guardar ingreso recurrente» **vuelve a mostrar** el diálogo y no envía nada hasta «Guardar igual»; las reglas de la clave (CA-RF06-148 a 155) valen para ese envío.
- **Y** «Volver» en el diálogo no envía nada y conserva la clave y el aviso.

---

## RF-06 — Mientras se guarda

**Sin límite de tiempo**, también durante el arranque del servidor. Al responder, todo vuelve a funcionar.

### CA-RF06-160 — Un solo envío y un indicador

Aplica a: Todas las hojas.

- **Dado** una solicitud en curso (guardar o eliminar)
- **Cuando** toco su botón una o varias veces seguidas
- **Entonces** veo un indicador de carga en el botón y hay una sola solicitud.

### CA-RF06-161 — No se puede salir

Aplica a: Todas las hojas.

- **Dado** una solicitud en curso
- **Cuando** toco «✕», «Volver», «Cerrar» o «Cancelar», el atrás de Android, fuera de la hoja, o deslizo en iOS
- **Entonces** no salgo ni cambio de paso, y esos botones (y «Atrás») se ven deshabilitados.

### CA-RF06-162 — No se puede cambiar nada

Aplica a: Todas las hojas.

- **Dado** una solicitud en curso
- **Cuando** intento escribir, elegir o tocar otra acción del formulario
- **Entonces** no pasa nada: campos, fechas y opciones están deshabilitados. En el pago de gasto fijo vale para las tres formas (tampoco se elige otro egreso o compra); en el ingreso recurrente, nuevo o **al editar**, también categoría, método, «Activo» y «Eliminar ingreso recurrente».

### CA-RF06-163 — En escritorio, lo de atrás no reemplaza el panel

Aplica a: las hojas que se abren como panel junto a una lista (gasto fijo, ingreso recurrente y, según D4, tarjeta, categoría y edición de movimiento).

- **Dado** una solicitud en curso en el panel
- **Cuando** toco otro elemento de la lista, «agregar» o la flecha de volver de la pantalla
- **Entonces** el panel sigue igual y veo la respuesta de mi envío.
- **Y** después de un fallo sí puedo cambiar de panel: la lista se vuelve a pedir (CA-RF06-158) y el aviso y la clave se conservan (CA-RF06-159).

### CA-RF06-164 — En palabras sencillas y en inglés

Aplica a: Todos.

- **Dado** el dispositivo en inglés
- **Cuando** veo el aviso de posible guardado y su enlace
- **Entonces** están en inglés, sin códigos ni términos técnicos.

---

## Decisiones

> Resuelta: **D1 — Sin borrador, ¿qué se recuerda?** Decidido: clave y aviso **en memoria** (sin almacenamiento), por formulario y recurso, mientras la app siga abierta, también al cerrar y reabrir o tras «Ver Movimientos»; aviso apenas falla; se borran al guardar y al cerrar sesión (CA-RF06-150, 155, 156, 159 y 166). Alternativas: a) vivir solo con el formulario abierto: más simple, pero cerrar y reabrir puede duplicar; b) guardar en el dispositivo como en #145: también cubre recargar o cerrar la app, bastante más trabajo.

> Resuelta: **D2 — ¿Dónde se revisa?** Decidido: Movimientos para lo que crea un movimiento (texto y enlace de #147); para recurrente, cargo fijo y gasto fijo nuevo, texto nuevo que manda a su lista, sin enlace. Alternativa: el mismo texto de Movimientos en todos (menos textos, pero allí no van a ver nada).

> Resuelta: **D3 — Pago de gasto fijo con «Ya lo anoté» o con compra de tarjeta.** No crean dinero y el servidor impide pagar dos veces (`OBLIGATION_ALREADY_PAID`). Decidido: la clave sigue como hoy (CA-RF40-F17) y solo se bloquean mientras guardan. Alternativa: la misma regla de clave que el pago nuevo.

> Resuelta: **D4 — ¿Qué más entra?** Decidido: aquí, el bloqueo mientras guardan en **todas** las demás hojas y diálogos (pediste deshabilitar todo), y la misma regla de clave para cargo fijo nuevo y gasto fijo nuevo, que sí pueden duplicarse y alterar cifras. Alternativas: a) solo los seis formularios de dinero y lo demás en otro issue; b) el bloqueo en todas, sin la clave en cargo fijo y gasto fijo.

> Resuelta: **D5 — Salidas que quedan mientras guarda.** No hay límite de tiempo: en las hojas del móvil la única salida puede ser **cerrar la app** (en la web también el atrás del navegador, y la barra lateral donde esté a la vista). Decidido: aceptarlo, igual que en #147 (CA-RF06-89 y 118). Alternativa: un tiempo máximo que libere la hoja con el aviso de posible guardado.

## Límites conocidos

- Si el servidor creó el registro pero no guardó la respuesta, contesta «en proceso» durante 2 minutos; pasados, un reintento puede duplicar.
- Cerrar o recargar la app olvida la clave y el aviso (D1).
- Tras el aviso, guardar **exactamente lo mismo** con la clave recordada devuelve el primer registro y no crea un segundo, aunque quisiera otro igual.

## No aplica en este paquete

- **Lista vacía y carga de listas:** no hay listas nuevas.
- **Contrato:** la excepción de la regla 5 de `coordination/contracts/errores.md` hoy solo nombra ingreso y egreso; hay que ampliarla (la escribe el arquitecto).

---

## Ampliación: cuando el servidor repite un guardado anterior

Estado: **Aprobado (2026-12-26)**, ampliación de #148 pedida tras la revisión con el backend real. Ante una respuesta repetida la app no dice «¡Listo!», dice «Ya se había guardado. No creamos otro.», y el siguiente guardado es una acción nueva. D6 a D13 (al final) están resueltas.

**Respuesta repetida:** éxito que trae la cabecera `Idempotent-Replayed: true`: el servidor devuelve lo que respondió la primera vez y no crea nada, aunque el registro ya se haya eliminado.

**Aplica a:** los ocho (**Todos**) y, según D11, ingreso, egreso y compra con tarjeta.

**Dependencia (D12):** para que la web pueda leer esa cabecera, el backend la tiene que exponer (aequo-backend#122). Si no se puede leer, la app se comporta como sin ella.

**Criterios aprobados que cambian, solo ante una respuesta repetida:**

| Criterio | Qué deja de valer |
|---|---|
| CA-RF06-149 (este archivo) | «veo lo mismo que en un guardado normal» cuando ya estaba guardado |
| Éxito de cada formulario (CA-RF28, CA-RF32, CA-RF34, CA-RF37, CA-RF29, CA-RF40-F17, CA-RF44) | «¡Listo!», o que la hoja se cierre sola |
| Éxito de compra con tarjeta (CA-RF26) y de ingreso y egreso (CA-RF06) | «¡Listo!» («Registrar otro» se ofrece desde #176, D18) |
| `02-registro-idempotencia.md`, CA-RF06-18 (D11) | «ve la misma confirmación "¡Listo!" … sin ningún aviso extra» |

El tercer límite conocido de arriba pasa a ser: la primera vez no crea un segundo registro, pero lo dice, y el siguiente guardado sí lo crea.

### CA-RF06-167 — No dice «¡Listo!»: dice que ya estaba

Aplica a: Todos.

- **Dado** un formulario listo para guardar, por ejemplo tras un envío cuya respuesta se perdió
- **Cuando** guardo y llega una respuesta repetida
- **Entonces** en lugar del formulario veo «Ya se había guardado. No creamos otro.» y debajo «Si lo eliminaste o deshiciste, guárdalo otra vez.», anunciados a los lectores de pantalla, y el botón «Listo».
- **Y** no veo «¡Listo!», la marca de éxito, cifras ni saldos, el aviso de posible guardado, un error ni «Guardar».
- **Y** no se envía nada más solo.
- **Y** vale igual en el primer toque de «Guardar» y en un reintento, y en el panel de escritorio.

### CA-RF06-168 — El siguiente guardado es una acción nueva

Aplica a: Todos.

- **Dado** que vi «Ya se había guardado. No creamos otro.»
- **Cuando** vuelvo a abrir ese formulario y guardo, aunque escriba exactamente lo mismo
- **Entonces** no hay aviso de posible guardado y la solicitud lleva una clave **nueva**.
- **Y** si el servidor lo crea, veo la confirmación de siempre (o la hoja se cierra).

### CA-RF06-169 — Lo de abajo se actualiza y «Listo» cierra

Aplica a: Todos.

- **Dado** la vista «Ya se había guardado»
- **Cuando** salgo de ella por cualquier vía: «Listo», «✕», «Volver», el atrás de Android, tocar fuera, deslizar en iOS, «Ver Movimientos», «Ver la tarjeta» o cambiar de panel
- **Entonces** el formulario se cierra como tras un guardado normal y la pantalla de abajo vuelve a pedir sus datos.
- **Y** dos toques seguidos cierran una sola vez.

### CA-RF06-170 — Ver lo que ya estaba guardado

Aplica a: Préstamo, Avance, Abono, Pago de tarjeta y Pago de gasto fijo.

- **Dado** la vista «Ya se había guardado»
- **Cuando** toco «Ver Movimientos»
- **Entonces** voy a Movimientos, que se pide de nuevo al servidor, sin enviar nada.
- **Y** el enlace cumple lo de CA-RF06-156 (se anuncia como enlace, 44×44, dos toques navegan una vez).
- **Y** en Recurrente, Cargo fijo y Gasto fijo nuevo no hay enlace: «Listo» deja ver la lista.

### CA-RF06-171 — Sin la cabecera, como siempre

Aplica a: Todos.

- **Dado** un reintento tras un envío sin confirmar
- **Cuando** el servidor responde con éxito **sin** esa cabecera (el primero no se había guardado)
- **Entonces** veo la confirmación de siempre y nunca «Ya se había guardado».

### CA-RF06-172 — En inglés

Aplica a: Todos.

- **Dado** el dispositivo en inglés
- **Cuando** llega una respuesta repetida
- **Entonces** veo "It was already saved. We didn't create another one." y "If you deleted or undid it, save it again.", con "Done" y, donde toque, "View Transactions".

### CA-RF06-173 — Ingreso recurrente con el día de hoy

Aplica a: Recurrente, toda creación repetida, con «Guardar igual» (CA-RF44-F28 y F29) o sin él.

- **Dado** que la creación responde repetida
- **Cuando** la app recibe la respuesta
- **Entonces** pide generar el movimiento de este mes (el servidor crea cada mes una sola vez), y veo «Ya se había guardado. No creamos otro.».
- **Y** si esa generación falla, no veo ningún error: el texto es el mismo.

### CA-RF06-174 — Ingreso, egreso y compra con tarjeta (D11)

- **Dado** un ingreso, un egreso o una compra con tarjeta, en el móvil o en escritorio
- **Cuando** guardo y llega una respuesta repetida
- **Entonces** veo lo de CA-RF06-167, con «Ver Movimientos» (en la compra, «Ver la tarjeta») y «Registrar otro», que empieza un registro limpio del mismo tipo.
  > Cambiado por #176 (`23-debts-from-register.md`, D18): antes «Ver Movimientos» o «Ver la tarjeta» iba en lugar de «Registrar otro».
- **Y** el borrador y la clave se borran como al guardar (CA-RF06-88), y el siguiente guardado es una acción nueva.

### Decisiones de la ampliación

> Resuelta: **D6 — ¿El formulario se cierra o queda abierto?** Decidido: vista final en el lugar de «¡Listo!», sin «Guardar», también en las cuatro hojas que hoy se cierran solas.

> Resuelta: **D7 — ¿La vista muestra el valor y el saldo?** Decidido: sin valor ni saldo.

> Resuelta: **D8 — ¿Cómo se llega a la lista?** Decidido: «Ver Movimientos» donde se crea un movimiento y solo «Listo» en los demás.

> Resuelta: **D9 — ¿Qué se refresca?** Decidido: se refresca lo mismo que tras un guardado normal, al salir de la vista por cualquier vía (CA-RF06-169).

> Resuelta: **D10 — Envíos de dos pasos y gasto fijo.** Decidido: el recurrente genera en toda creación repetida y un fallo al generar no se avisa (CA-RF06-173); «Ya lo anoté» y «compra con tarjeta» quedan como están.

> Resuelta: **D11 — ¿Entran ingreso, egreso y compra con tarjeta?** Decidido: entran ingreso, egreso y compra con tarjeta (CA-RF06-174).

> Resuelta: **D12 — La web no puede leer la cabecera.** Decidido: el backend expone la cabecera (aequo-backend#122).

> Resuelta: **D13 — ¿Y si lo eliminé?** Decidido: bajo «Ya se había guardado. No creamos otro.» va «Si lo eliminaste o deshiciste, guárdalo otra vez.» (en inglés "If you deleted or undid it, save it again.").
