# Criterios de aceptación — 23. Préstamos y abonos desde «Registrar ingreso» y «Registrar egreso» (#176)

Estado: Aprobado (2026-12-31). D1 a D17 como se recomendaron, salvo D9, que cambió: el préstamo o el abono registrado desde «Registrar ingreso» o «Registrar egreso» también ofrece «Registrar otro».

Cubre RF-05 (registrar un movimiento), RF-34 a RF-36 (préstamo recibido) y RF-37 (abono a un préstamo) sin pasar por el apartado Préstamos, y el medio de pago de préstamos y abonos (también en `/new-loan` y en la hoja «Pago de deuda»).

**Fuera de este paquete:** implementar el backend; la tarjeta de crédito como medio de un préstamo o abono; mostrar el medio de pago en las listas de préstamos y abonos (no cambian); lo demás del apartado Préstamos, la hoja «Pago de deuda» y `/new-loan` (se conservan, con sus criterios `06-prestamos.md` y `06-abonos.md`); adaptar el formulario de dos columnas a préstamos o abonos; borrador propio de la rama. Colores, posición y modo claro y oscuro: revisión visual.

**Contrato** (`coordination/contracts/deudas.md`; la app decide por `code`):
- `GET /debts` → `{ totalOwed, items }`; cada deuda trae `creditor`, `settled`, `balance` y `loans`.
- `POST /debts/loans` (`Idempotency-Key`), cuerpo `{ creditor, amount, date, description?, interestType?, interestValue?, paymentMethod? }`.
- `POST /debts/:debtId/payments` (`Idempotency-Key`), cuerpo `{ amount, date, description?, paymentMethod? }`.
- **PROPUESTO, el backend aún no lo implementa** (sección «Cambio PROPUESTO: medio de pago»): `paymentMethod` `CASH`, `DEBIT` o `TRANSFER`; omitido es `CASH`; va en `loan` y `payment` de las respuestas y forma parte de la idempotencia. Hoy el backend rechaza el campo con `400`: este paquete depende de ese cambio.

No se necesitan funciones nuevas en el adaptador. Las pruebas simulan `lib/api/*`.

**Datos de prueba** (hoy es el 31 de diciembre de 2026):

| Deuda | `settled` | `balance` | Préstamo más antiguo |
|---|---|---|---|
| Bancolombia | no | 1020000 | 2026-10-01 |
| Papá | no | 550000 | 2026-08-15 |
| Juan | sí (todas sus deudas pagadas) | 0 | 2026-07-05 |

**«La opción»** es «Abono a un préstamo» en el egreso y «Me prestaron» en el ingreso. **«La rama»** son los pasos que abre.

---

## RF-05 — La pregunta y la opción

### CA-RF05-R01 — El paso 2 del móvil pregunta por el tipo

- **Dado** el registro en móvil con un valor escrito
- **Cuando** llega al paso 2
- **Entonces** el egreso pregunta «¿Qué tipo de egreso es?» y el ingreso «¿Qué tipo de ingreso es?»; no aparece «¿En qué categoría?».
- **Y** «Buscar categoría», «+ Agregar categoría» y «Mis categorías» conservan sus textos.

### CA-RF05-R02 — El formulario de escritorio cambia el título del campo

- **Dado** el formulario de escritorio
- **Cuando** lo ve
- **Entonces** el campo de categorías se titula «Tipo de egreso» o «Tipo de ingreso», según el botón con el que entró, en lugar de «Categoría».

### CA-RF05-R03 — La opción del egreso, encima del buscador

- **Dado** el egreso (paso 2 del móvil o formulario de escritorio)
- **Cuando** ve el tipo de egreso
- **Entonces** ve, aparte y antes del buscador y de las categorías, «Abono a un préstamo» con «Le pago a quien me prestó»; no ve «Me prestaron».

### CA-RF05-R04 — La opción del ingreso, encima del buscador

- **Dado** el ingreso (móvil o escritorio)
- **Cuando** ve el tipo de ingreso
- **Entonces** ve, antes del buscador y de las categorías, «Me prestaron» con «No cuenta como ingreso tuyo»; no ve «Abono a un préstamo».

### CA-RF05-R05 — La opción no depende de las categorías

- **Dado** el paso 2
- **Cuando** las categorías aún cargan (arranque en frío, RNF-02), fallan, o la búsqueda no encuentra ninguna
- **Entonces** la opción se sigue viendo y se puede tocar.
- **Y** ver la opción no hace ninguna consulta de préstamos.

### CA-RF05-R06 — Lo demás del registro no cambia

- **Dado** el paso 2
- **Cuando** toca una categoría
- **Entonces** sigue al método de pago como hoy y el movimiento se guarda como hoy.
- **Y** la opción no aparece como categoría en «Mis categorías», en la edición de un movimiento ni en los ingresos recurrentes.

### CA-RF05-R07 — Elegir la opción conserva el valor

- **Dado** el paso 2 con un valor de 100000
- **Cuando** toca la opción
- **Entonces** ve el primer paso de la rama («¿A quién le abonas?» o «¿Quién te prestó?») y el resumen final dice «$ 100.000»; no se le vuelve a pedir el valor. El medio de pago se pregunta dentro de la rama (CA-RF37-R15 y CA-RF34-R07).
- **Y** un valor con centavos viaja igual (1500,5 se envía como 1500.5).
- **Y** al corregir «Categoría» desde el resumen de un ingreso o egreso la opción se ve; al elegirla, «Atrás» vuelve al paso 2, no al resumen. (D6)
- **Y** del ingreso o egreso queda solo el valor, aunque ya tuviera categoría, método, fecha o nota (un borrador recuperado, o una corrección desde el resumen): al volver al paso 2 no hay nada elegido y, al tocar una categoría, sigue al método de pago, sin saltar al resumen.

### CA-RF05-R08 — La opción es accesible

- **Dado** el paso 2 o el formulario de escritorio
- **Cuando** un lector de pantalla llega a la opción
- **Entonces** la anuncia como un botón con las dos frases («Abono a un préstamo, Le pago a quien me prestó»; «Me prestaron, No cuenta como ingreso tuyo»), con un objetivo táctil de al menos 44 px.

---

## RF-37 — Abono desde «Registrar egreso»

### CA-RF37-R01 — «¿A quién le abonas?» lista las deudas activas

- **Dado** las deudas de prueba
- **Cuando** toca «Abono a un préstamo»
- **Entonces** ve «¿A quién le abonas?», «Atrás» y, en el orden del backend, «Bancolombia» con «Saldo $ 1.020.000» y «Papá» con «Saldo $ 550.000»; no ve a «Juan».
- **Y** cada fila es un botón de al menos 44 px que se anuncia como una frase («Papá, Saldo $ 550.000»).
- **Y** el saldo es el `balance` que llega, redondeado al peso solo al mostrarlo; la app no suma ni calcula.
- **Y** la lista se pide cada vez que se muestra este paso.

### CA-RF37-R02 — Cargando las deudas

- **Dado** que `GET /debts` no ha respondido (arranque en frío, RNF-02)
- **Cuando** está en «¿A quién le abonas?»
- **Entonces** ve el indicador «Cargando tus préstamos» y «Atrás»; no ve filas ni el aviso de vacío.

### CA-RF37-R03 — La lista falla y se reintenta

- **Dado** que `GET /debts` falla
- **Cuando** termina
- **Entonces** ve «No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.» (sin conexión) o «No pudimos cargar tus préstamos. Inténtalo de nuevo en unos minutos.» (otro fallo), con «Reintentar», que vuelve a consultar, y «Atrás».
- **Y** con un `401` la sesión se cierra, sin aviso propio.

### CA-RF37-R04 — Sin préstamos por pagar

- **Dado** que no hay deudas o todas están pagadas
- **Cuando** toca «Abono a un préstamo» (la opción se ve igual que siempre)
- **Entonces** ve «No tienes préstamos por pagar» y «Atrás»; no hay forma de continuar. (D3)

### CA-RF37-R05 — La fecha

- **Dado** «¿A quién le abonas?», con «Papá» elegido y el paso del medio de pago a la vista
- **Cuando** toca «Efectivo»
- **Entonces** ve «¿Cuándo fue?» con «Hoy» elegida, «Ayer», «Otra fecha», «Atrás» y «Siguiente».

### CA-RF37-R06 — Nota opcional y resumen

- **Dado** un abono de 100000 a «Papá», de hoy
- **Cuando** toca «Siguiente»
- **Entonces** ve «¿Quieres agregar una nota?», con «Nota» (máximo 200), y el resumen: «Valor» «$ 100.000», «A quién» «Papá», «Le debes hoy» «$ 550.000», «Método» «Efectivo», «Fecha» «Hoy»; «Atrás» y «Guardar».
- **Y** no ve categoría ni cuotas, y la app no calcula lo que quedará.

### CA-RF37-R07 — Corregir desde el resumen

- **Dado** el resumen del abono
- **Cuando** toca «Valor», «A quién», «Método» o «Fecha»
- **Entonces** va a ese paso y, al confirmarlo, vuelve al resumen con el dato nuevo y lo demás intacto (incluida la nota); «Atrás» en ese paso vuelve al resumen sin cambiar nada.

### CA-RF37-R08 — Guardar envía solo lo necesario

- **Dado** el resumen
- **Cuando** toca «Guardar»
- **Entonces** se llama una vez a `createDebtPayment` con el `id` de la deuda elegida, `{ amount: 100000, date: '2026-12-31', paymentMethod: 'CASH' }` (el medio elegido: `CASH`, `DEBIT` o `TRANSFER`) y una clave UUID; `description` solo va si escribió una nota (recortada).
- **Y** no se crea ningún movimiento aparte (`createTransaction`), préstamo ni compra.

### CA-RF37-R09 — Mientras guarda

- **Dado** que el backend aún no responde
- **Cuando** toca «Guardar» dos veces seguidas
- **Entonces** hay una sola solicitud, se ve un indicador en el botón, y «Guardar», «Atrás», «Cerrar», las filas del resumen y la nota no permiten cambios.

### CA-RF37-R10 — Confirmación con lo que queda

- **Dado** que el backend responde `201` con `amount` 100000, `creditor` «Papá», `balance` 450000 y `settled: false`
- **Cuando** se guarda
- **Entonces** ve «¡Listo!», «Registramos tu abono de $ 100.000 a Papá.», «Todavía le debes $ 450.000.», «Listo» (principal), que cierra el registro, y «Registrar otro». (D9, CA-RF05-R23)
- **Y** la hoja «Pago de deuda» sigue sin ofrecer «Registrar otro».

### CA-RF37-R11 — Deuda saldada

- **Dado** que responde `settled: true`
- **Cuando** se guarda
- **Entonces** ve «Ya no le debes nada a Papá.» en lugar de «Todavía le debes».

### CA-RF37-R12 — Fecha anterior al préstamo

- **Dado** un abono a «Papá» con fecha 2026-08-14
- **Cuando** toca «Guardar»
- **Entonces** ve «El abono no puede ser anterior al préstamo (…)» con la fecha del préstamo más antiguo en palabras, y no se envía nada.
- **Y** al corregir la fecha desde el resumen el aviso desaparece y puede guardar; el 15 de agosto sí se acepta.

### CA-RF37-R13 — Abono mayor que la deuda

- **Dado** un abono de 600000 a «Papá»
- **Cuando** toca «Guardar»
- **Entonces** se envía (la app no compara con el saldo) y, con `409` `DEBT_PAYMENT_EXCEEDS_BALANCE`, ve «Ese abono es más de lo que debes. Revisa el valor e inténtalo con uno menor.», con el resumen intacto.
- **Y** puede tocar «Valor», corregirlo y volver a guardar, con una clave nueva si no hay envíos anteriores sin confirmar; si los hay, va la misma clave y el aviso de posible guardado sigue (CA-RF06-148 y 154).

### CA-RF37-R14 — Otros errores al guardar

- **Dado** el resumen
- **Cuando** el guardado falla
- **Entonces** ve el aviso como alerta, con lo escrito intacto:

| Respuesta | Qué ve |
|---|---|
| sin conexión | «No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.» |
| `409` `IDEMPOTENCY_IN_PROGRESS` | «Tu abono todavía se está guardando. Espera unos segundos e inténtalo de nuevo.» |
| `409` `DEBT_SETTLED` | «Esta deuda ya está pagada: no necesita más abonos.» |
| `404` `DEBT_NOT_FOUND` | «Este préstamo ya no existe.» |
| `409` `DEBT_PAYMENT_BEFORE_LOAN` | El aviso de CA-RF37-R12, no el mensaje del servidor. |
| `400`, `5xx` | «No pudimos guardar tu abono. Revisa los datos e inténtalo de nuevo.» |
| `422` `IDEMPOTENCY_KEY_REUSED` | Solo el aviso de posible guardado (CA-RF05-R09), sin error genérico (CA-RF06-151). |

- **Y** con un `401` la sesión se cierra, sin aviso propio.
- **Y** tras `DEBT_SETTLED` o `DEBT_NOT_FOUND`, al volver a «¿A quién le abonas?» la lista se vuelve a pedir.

### CA-RF37-R15 — El medio de pago del abono

- **Dado** «¿A quién le abonas?»
- **Cuando** toca «Papá»
- **Entonces** ve el paso 3, «¿Cómo pagaste?», con «Efectivo», «Tarjeta débito», «Transferencia» y «Atrás», ninguno elegido; no ve «Tarjeta crédito». (D16)
- **Y** al tocar una opción avanza a la fecha; si vuelve a este paso, la ve marcada.

### CA-RF37-R16 — El medio de pago en la hoja «Pago de deuda»

- **Dado** la hoja «Pago de deuda», abierta desde el apartado Préstamos
- **Cuando** la ve
- **Entonces** además de sus campos ve «Método de pago» con «Efectivo» (elegido), «Tarjeta débito» y «Transferencia», sin «Tarjeta crédito». (D15)
- **Y** al guardar se envía el elegido en `paymentMethod` (`CASH` si no lo cambió).
- **Y** cambiarlo quita el aviso de error, como los demás campos, y mientras guarda no se puede cambiar.
- **Y** las listas de préstamos y de abonos se ven como hoy, sin el medio de pago.

---

## RF-34 a RF-36 — Préstamo desde «Registrar ingreso»

Se comporta como el registro de préstamo de `/new-loan`; aquí se comprueba dentro de «Registrar ingreso».

### CA-RF34-R01 — «¿Quién te prestó?»

- **Dado** las deudas de prueba
- **Cuando** toca «Me prestaron»
- **Entonces** ve «¿Quién te prestó?», «Bancolombia», «Papá», «Juan» (cada nombre una vez), «+ Nuevo prestamista» y «Atrás».
- **Y** un prestamista nuevo escribe «¿Cómo se llama?» (máximo 50) y «Siguiente» está deshabilitado mientras esté vacío o solo con espacios.

### CA-RF34-R02 — Carga, error y vacío de «¿Quién te prestó?»

- **Dado** el mismo paso
- **Cuando** `GET /debts` no ha respondido, falla o entrega una lista vacía
- **Entonces** respectivamente: «Cargando tus préstamos»; el aviso de CA-RF37-R03 con «Reintentar»; solo «+ Nuevo prestamista». «Atrás» está en los tres casos.

### CA-RF35-R01 — A quien ya le debes no se le pregunta el interés

- **Dado** «Papá», con una deuda activa
- **Cuando** lo toca, o escribe « papá » como prestamista nuevo
- **Entonces** no se le pregunta el interés: pasa a «¿Cómo lo recibiste?» y de ahí a «¿Cuándo fue?» (CA-RF34-R07); el resumen muestra las condiciones que ya tiene y la solicitud lleva `creditor: 'Papá'` sin `interestType` ni `interestValue`.

### CA-RF36-R01 — A alguien nuevo se le pregunta el interés

- **Dado** un nombre nuevo, o «Juan» (deudas pagadas)
- **Cuando** lo elige
- **Entonces** ve «¿Tiene interés?» con «Sin interés» (elegida), «Cada mes» y «Valor fijo», y después la fecha.
- **Y** lo elegido se envía como en CA-RF36-F02 a F04 (por ejemplo, «2» cada mes es `interestType: 'RATE', interestValue: 0.02`).

### CA-RF34-R03 — Fecha, nota y resumen

- **Dado** un préstamo de 500000 de «Juan», sin interés
- **Cuando** pasa la fecha («Hoy» elegida, «Siguiente»)
- **Entonces** ve «¿Quieres agregar una nota?» y el resumen: valor «$ 500.000», «Te prestó» «Juan», «Condiciones» «Sin interés», «Método» «Efectivo», fecha «Hoy»; «Este dinero entra como dinero recibido: no cuenta como ingreso propio.»; «Atrás» y «Guardar».

### CA-RF34-R04 — Guardar crea un préstamo, no un ingreso, y una sola vez

- **Dado** el resumen
- **Cuando** toca «Guardar» dos veces seguidas y el backend tarda en responder
- **Entonces** hay una sola llamada a `createLoan`, con clave UUID; se ve un indicador y «Guardar», «Atrás», «Cerrar» y la fila «Método» del resumen no responden.
- **Y** no se llama a `createTransaction`.

### CA-RF34-R05 — Confirmación del préstamo

- **Dado** que responde `debtCreated: true`, acreedor «Juan», 500000
- **Cuando** se guarda
- **Entonces** ve «¡Listo!», «Registramos que Juan te prestó $ 500.000.», la nota de dinero recibido, «Listo» (principal), que cierra el registro, y «Registrar otro». (D9, CA-RF05-R23)
- **Y** con `debtCreated: false`, acreedor «Papá», 200000, ve «Sumamos $ 200.000 a lo que ya le debes a Papá.».
- **Y** `/new-loan` sigue sin ofrecer «Registrar otro» (CA-RF06-70).

### CA-RF34-R06 — Errores al guardar el préstamo

- **Dado** el resumen
- **Cuando** el guardado falla
- **Entonces** ve, como alerta y con el resumen intacto, los mismos avisos de CA-RF34-F20 (sin conexión, todavía guardándose, otro interés, registro simultáneo y, con `400` o `5xx`, «No pudimos guardar tu préstamo. Revisa los datos e inténtalo de nuevo.»).
- **Y** con `422` `IDEMPOTENCY_KEY_REUSED` ve solo el aviso de posible guardado, sin error genérico (CA-RF06-151).
- **Y** con un `401` la sesión se cierra, sin aviso propio.

### CA-RF34-R07 — El medio de pago del préstamo, también en `/new-loan`

Aplica a la rama de «Registrar ingreso» y a `/new-loan`.

- **Dado** un préstamo de alguien a quien ya le debe, o de alguien nuevo después del interés
- **Cuando** pasa de ese paso
- **Entonces** ve el paso 3, «¿Cómo lo recibiste?», con «Efectivo», «Tarjeta débito», «Transferencia» y «Atrás», ninguno elegido; al tocar una opción avanza a «¿Cuándo fue?». (D16)
- **Y** el resumen dice «Método» con lo elegido; al tocarlo vuelve a este paso, con la opción marcada, y al elegir otra (o con «Atrás») regresa al resumen con lo demás intacto.
- **Y** al guardar, `createLoan` lleva `paymentMethod` `CASH`, `DEBIT` o `TRANSFER`. (D17)

---

## Respuesta dudosa o repetida (préstamo y abono)

Valen las reglas de `16-duplicados-formularios.md` (CA-RF06-148 a 159). **Envío sin confirmar:** el que aún no responde, o falla sin conexión, con cualquier `5xx` o porque todavía se está guardando.

### CA-RF05-R09 — Si puede haberse guardado, se avisa

- **Dado** el resumen de un préstamo o de un abono
- **Cuando** el envío queda sin confirmar (sin conexión, cualquier `5xx`, por ejemplo `500`, `502` o `503`, o todavía guardándose)
- **Entonces** además del error ve, junto a «Guardar», una sola vez y como alerta, «Puede que ya se haya guardado. Revisa Movimientos antes de guardar.» con «Ver Movimientos», que lleva a Movimientos sin enviar nada.
- **Y** el aviso no se quita con un rechazo claro posterior.
- **Y** si sus únicos envíos fueron un rechazo claro (`400`, `DEBT_PAYMENT_EXCEEDS_BALANCE`, `DEBT_PAYMENT_BEFORE_LOAN`, `DEBT_SETTLED`, `DEBT_INTEREST_MISMATCH`) no ve ese aviso.

### CA-RF05-R10 — Reintentar no duplica, tampoco después de salir

- **Dado** un envío sin confirmar de hace menos de 23 horas
- **Cuando** toca «Guardar», haya cambiado datos (también el medio de pago) o no
- **Entonces** la solicitud lleva la misma clave.
- **Y** tras un `422` `IDEMPOTENCY_KEY_REUSED` no se envía nada solo y el siguiente «Guardar» lleva una clave nueva.
- **Y** sin haber cerrado la app, la clave y el aviso se conservan al volver al paso 2 y entrar otra vez a la rama, tras «Sí, cancelar» y tras «Ver Movimientos»: el aviso se ve bajo el título antes de poder guardar.
- **Y** la memoria del préstamo es la misma de `/new-loan` («Préstamo recibido»), en los dos sentidos; la del abono es la de la hoja «Pago de deuda» de esa deuda, en los dos sentidos. Otra deuda no muestra el aviso ni usa esa clave.

### CA-RF05-R11 — Respuesta repetida

- **Dado** que el backend contesta que ese préstamo o abono ya estaba guardado
- **Cuando** llega la respuesta
- **Entonces** ve «Ya se había guardado. No creamos otro.», «Ver Movimientos», «Listo» y «Registrar otro», sin «¡Listo!» ni cifras.
- **Y** «Registrar otro» empieza un registro del mismo tipo, limpio (como en CA-RF05-R23) y con otra clave. (D18)
- **Y** vale igual para el movimiento y la compra con tarjeta que empiezan en «Registrar ingreso» o «Registrar egreso» (CA-RF06-174, `16-duplicados-formularios.md`); `/new-loan` y las hojas no cambian.

---

## Moverse, salir y borrador

### CA-RF05-R12 — «Atrás» vuelve al paso anterior

- **Dado** la rama en móvil
- **Cuando** toca «Atrás»
- **Entonces** vuelve: del resumen a la fecha; de la fecha al medio de pago; del medio de pago al interés (préstamo nuevo) o a la lista de personas; del interés a «¿Quién te prestó?»; de «¿A quién le abonas?» o «¿Quién te prestó?» al paso 2 con la pregunta del tipo, y de ahí al valor, que sigue escrito. (D13)
- **Y** al volver a entrar a la rama no hay nada elegido: ni persona, ni interés, ni medio de pago, ni fecha distinta de hoy, ni nota. (D13)

### CA-RF05-R13 — El encabezado de la rama

- **Dado** la rama en móvil
- **Cuando** avanza
- **Entonces** ve «Cerrar», el título «Préstamo recibido» o «Abono a un préstamo» y el número de paso: personas «2 de 5», interés «3 de 5», medio de pago «3 de 5», fecha «4 de 5», resumen «5 de 5». (D8)

### CA-RF05-R14 — Salir a mitad pide confirmación

- **Dado** cualquier paso de la rama, antes de guardar
- **Cuando** toca «Cerrar» (o el atrás de Android)
- **Entonces** ve «¿Seguro que quieres cancelar?»; «Seguir registrando» lo deja donde estaba y «Sí, cancelar» cierra el registro, sin guardar nada y sin dejar borrador.
- **Y** mientras guarda, ni «Cerrar» ni el atrás hacen nada.
- **Y** si antes hubo un envío sin confirmar, cancelar no olvida su clave ni su aviso (CA-RF05-R10).
- **Y** si había un ingreso o egreso sin confirmar, cancelar desde la rama borra lo escrito, como en cualquier cancelación. (D20)

### CA-RF05-R15 — Al recargar se vuelve al paso 2 con el valor

- **Dado** un usuario en cualquier paso de la rama, sin ningún envío sin confirmar
- **Cuando** la app o la página se recarga y vuelve a entrar al registro del mismo tipo
- **Entonces** ve el paso 2 («¿Qué tipo de … es?») con «Recuperamos lo que estabas escribiendo.»; «Atrás» muestra el valor. No se recuperan la persona, el interés, el medio de pago, la fecha ni la nota de la rama. (D4)
- **Y** vale también si el borrador ya tenía categoría o método al elegir la opción: no se retoma en el método ni en el resumen.
- **Y** tras un envío sin confirmar de préstamo o abono (incluida la recarga mientras aún no responde), aunque haya vuelto al paso 2, el borrador está descartado: empieza en el paso 1, sin valor y sin «Recuperamos lo que estabas escribiendo.». (D4)
- **Y** lo descartado es solo lo anterior: si tras ese envío vuelve al paso 2 y escribe algo nuevo (otro valor o una categoría), eso sí se conserva como borrador y se recupera al recargar.

### CA-RF05-R16 — Guardado el préstamo o el abono, el borrador no reaparece

- **Dado** un préstamo o un abono guardado (o contestado como ya guardado)
- **Cuando** vuelve a «Registrar ingreso» o «Registrar egreso» del mismo tipo
- **Entonces** empieza en el paso 1, sin valor y sin «Recuperamos lo que estabas escribiendo.».
- **Y** vale también si la respuesta llega cuando la pantalla ya se había cerrado.
- **Y** si para entonces ya había escrito otro registro del mismo tipo, la respuesta tardía no borra ese borrador.

### CA-RF05-R17 — Si seguro no se guardó, el borrador sigue

- **Dado** un guardado con un rechazo claro, sin envíos anteriores sin confirmar
- **Cuando** se recarga el registro
- **Entonces** recupera el valor, como en CA-RF05-R15.
- **Y** tras un envío sin confirmar no lo recupera, aunque un intento posterior sea rechazado con claridad.

### CA-RF05-R22 — Guardar un préstamo o abono descarta el borrador que quizá ya se había guardado

- **Dado** un ingreso o egreso enviado sin confirmar, con su aviso
- **Cuando** elige la opción y guarda un préstamo o un abono
- **Entonces** al volver al registro de ese tipo empieza en el paso 1, sin valor, sin «Recuperamos lo que estabas escribiendo.» y sin el aviso. (D12)

### CA-RF05-R23 — «Registrar otro» empieza de cero

- **Dado** la confirmación de un préstamo o de un abono registrado desde «Registrar ingreso» o «Registrar egreso»
- **Cuando** toca «Registrar otro»
- **Entonces** empieza un registro del mismo tipo desde el valor («1 de 5»; en escritorio, el formulario), vacío: sin valor, categoría, persona, interés, medio de pago, fecha elegida ni nota, y sin «Recuperamos lo que estabas escribiendo.». (D9)
- **Y** lo que guarde después, aunque sea igual, va con otra clave de idempotencia; si elige la opción, las deudas se vuelven a pedir.

---

## Escritorio

### CA-RF05-R18 — La opción sigue paso a paso

- **Dado** el formulario de escritorio con el valor 100000
- **Cuando** toca la opción
- **Entonces** en lugar del formulario ve los pasos de la rama, uno a la vez, con los mismos textos, estados, guardado y confirmación que en móvil. (D2)
- **Y** «Atrás» en el primer paso de la rama vuelve al formulario con el valor y sin categoría, método, fecha elegida ni nota (CA-RF05-R07).

### CA-RF05-R19 — Escritorio sin valor escrito

- **Dado** el formulario sin valor
- **Cuando** toca la opción
- **Entonces** la rama empieza pidiendo el valor («¿Cuánto fue el abono?» o «¿Cuánto te prestaron?»), con «Siguiente» deshabilitado hasta que sea mayor que cero. (D7)
- **Y** al pedir el valor hay «Atrás», que vuelve al formulario. (D19)

### CA-RF05-R20 — Cambiar el ancho no pierde el avance

- **Dado** la rama en un paso con datos elegidos
- **Cuando** la ventana cruza los 768 px
- **Entonces** sigue en el mismo paso con lo elegido.

---

## Lenguaje

### CA-RF05-R21 — Textos cotidianos, en español e inglés

- **Dado** cualquier pantalla de este paquete
- **Cuando** se lee, con el dispositivo en español o en inglés
- **Entonces** no hay términos contables, códigos ni mensajes en otro idioma, y los textos nuevos salen así (D14):

| Español | English |
|---|---|
| ¿Qué tipo de egreso es? | What kind of expense is it? |
| ¿Qué tipo de ingreso es? | What kind of income is it? |
| Tipo de egreso / Tipo de ingreso | Expense type / Income type |
| Abono a un préstamo / Le pago a quien me prestó | Loan payment / I'm paying who lent to me |
| Me prestaron / No cuenta como ingreso tuyo | I got a loan / It doesn't count as your income |
| ¿A quién le abonas? | Who are you paying? |
| ¿Cuánto fue el abono? | How much was the payment? |
| No tienes préstamos por pagar | You have no loans to pay |
| A quién / Le debes hoy | To / You owe today |

---

## Decisiones

Del desarrollador o propuestas en el encargo (se aprueban con los criterios):

- Los dos botones siguen fijando el tipo, y el paso 2 pregunta por el «tipo de ingreso o egreso».
- **D1** — La opción va aparte, encima del buscador y de las categorías; el valor se conserva.
- **D2** — En escritorio la rama va paso a paso; el formulario de dos columnas no se adapta.
- **D3** — Sin deudas activas la opción se ve igual y el paso lo dice.
- Préstamos y abonos preguntan el medio de pago (efectivo, débito o transferencia; sin tarjeta de crédito), en la rama, en `/new-loan` y en «Pago de deuda»; en el paso a paso es el paso 3 y el resumen lo muestra y deja corregirlo.
- **D4** — La rama no guarda borrador propio, y tras un envío sin confirmar se descarta el borrador del ingreso o egreso.
- **D5** — Las filas «Categoría» de los resúmenes y la hoja de editar un movimiento siguen diciendo «Categoría».
- **D6** — Al corregir la categoría desde el resumen se ve la opción.
- **D7** — En escritorio sin valor, la rama empieza pidiéndolo. De la fecha y la nota del formulario no se pasa nada.
- **D8** — Título «Abono a un préstamo» y numeración: personas 2, interés y medio de pago 3, fecha 4, resumen 5.
- **D9** — La confirmación ofrece «Listo» y «Registrar otro», que empieza un registro nuevo del mismo tipo con otra clave. `/new-loan` y «Pago de deuda» no cambian en esto.
- **D10** — La fecha de la rama usa «Siguiente».
- **D11** — «Saldo $ …», «A quién», «Le debes hoy».
- **D12** — Guardar un préstamo o abono descarta el borrador que tenía un envío sin confirmar, aviso incluido.
- **D13** — Al volver al paso 2 solo se conserva el valor.
- **D14** — Los textos en inglés de CA-RF05-R21.
- **D15** — En «Pago de deuda», «Efectivo» viene elegido.
- **D16** — En el paso a paso no viene ningún medio de pago elegido.
- **D17** — La app envía siempre `paymentMethod`, también `CASH`.
- **D18** — «Ya se había guardado», en los registros que empiezan en «Registrar ingreso» o «Registrar egreso», ofrece además «Registrar otro», sin textos nuevos ni detalle de lo guardado.
- **D19** — En escritorio, al pedir primero el valor hay «Atrás», que vuelve al formulario.
- **D20** — Cancelar desde la rama borra también el ingreso o egreso sin confirmar.

## Efecto en lo que ya está aprobado (requiere permiso antes de tocar pruebas)

- `__tests__/idioma-diccionario.test.ts` (clave `whichCategory`) y `__tests__/idioma-registro.test.tsx` (espera «Which category?») fijan la pregunta anterior.
- `criteria/08-idiomas.md` (tabla), `02-categorias-crear.md` y `22-category-icons.md` la nombran.
- Por el título del campo en escritorio (CA-RF05-R02): CA-RNF05-135 (`02-registro-escritorio.md`) y su prueba en `__tests__/register-desktop.test.tsx`.
- Por «Registrar otro» ante una respuesta repetida (D18): CA-RF06-174 y la tabla de la ampliación de #148 (`16-duplicados-formularios.md`) y `__tests__/duplicates-review.test.tsx`.

Por el medio de pago:

- Criterios que cambian: CA-RF34-F14 («Atrás» desde la fecha), F15 («no ve método de pago») y F16 («no se envía el método»); CA-RF35-F01 (ya no salta directo a la fecha); CA-RF37-F05 (campos de la hoja), F11 y F12 (cuerpo enviado).
- Pruebas que pasan por el nuevo paso de `/new-loan`: `__tests__/helpers/loans.tsx` (`selectLender`, `aTheDate`), `helpers/duplicates.tsx`, `loans-register`, `loans-save`, `duplicates-key` e `idioma-prestamos`; por esas ayudas, `amount-cents-forms` y las `duplicates-*` pueden necesitar ajuste.
- Pruebas que fijan el cuerpo exacto sin `paymentMethod` (según D17): `loans-register`, `loans-save`, `debt-payments-sheet` (CA-RF37-F11 y F12) e `idioma-prestamos`.
