# Criterios de aceptación — 26. Avisos al guardar, editar y eliminar (issue #182)

Estado: Aprobado (2026-12-31)

Boceto aprobado: `coordination/boceto-182-avisos.png` (mandan la disposición y los textos; los colores salen del tema).

- **Aviso breve** (éxito): abajo, con un chulo y una frase. Se quita solo.
- **Ventana de fallo**: ícono de alerta, título, qué pasó, «Qué puedes hacer:» con la acción, y el botón. La cierra la persona.
- Los errores de un campo que la app detecta antes de enviar («Escribe un valor», etc.) siguen debajo del campo, sin ventana.
- El «¡Listo!» a pantalla completa de registrar ingreso, egreso, compra, avance, préstamo y abono desde el registro **no cambia** y no lleva aviso breve. Tampoco cambia «Ya se había guardado. No creamos otro.» (criteria/16).
- «Reintentar» es volver a tocar «Guardar» o «Eliminar», con las reglas de clave y avisos ya aprobadas.

## Inventario de acciones

En el fallo general, el título y la acción son las dos frases del texto que ya existe hoy. En inglés se parte igual el texto inglés que ya existe.

| Acción                                                                   | Éxito (es / en)                                                                      | Fallo general: título                                                                               | Qué puedes hacer                                                                          |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Registrar ingreso o egreso                                               | «¡Listo!» (no cambia)                                                                | No pudimos guardar tu movimiento                                                                    | Revisa los datos e inténtalo de nuevo.                                                    |
| Registrar compra o avance                                                | «¡Listo!» (no cambia)                                                                | No pudimos guardar tu compra / avance                                                               | Revisa los datos e inténtalo de nuevo.                                                    |
| Registrar préstamo                                                       | «¡Listo!» (no cambia)                                                                | No pudimos guardar tu préstamo                                                                      | Revisa los datos e inténtalo de nuevo.                                                    |
| Abono desde el registro                                                  | «¡Listo!» (no cambia)                                                                | No pudimos guardar tu abono                                                                         | Revisa los datos e inténtalo de nuevo.                                                    |
| Editar movimiento                                                        | Movimiento guardado / Transaction saved                                              | No pudimos guardar los cambios                                                                      | Revisa los datos e inténtalo de nuevo.                                                    |
| Eliminar movimiento                                                      | Movimiento eliminado / Transaction deleted                                           | No pudimos eliminar el movimiento                                                                   | Inténtalo de nuevo en unos minutos.                                                       |
| Crear o editar categoría                                                 | Categoría guardada / Category saved                                                  | No pudimos guardar la categoría                                                                     | Revisa el nombre e inténtalo de nuevo.                                                    |
| Eliminar categoría                                                       | Categoría eliminada / Category deleted                                               | No pudimos eliminar la categoría                                                                    | Inténtalo de nuevo en unos minutos.                                                       |
| Crear o editar tarjeta                                                   | Tarjeta guardada / Card saved                                                        | No pudimos guardar tu tarjeta                                                                       | Revisa los datos e inténtalo de nuevo.                                                    |
| Eliminar tarjeta                                                         | Tarjeta eliminada / Card deleted                                                     | No pudimos eliminarla (en todos sus fallos)                                                         | Inténtalo de nuevo en unos minutos.                                                       |
| Crear o editar cargo fijo                                                | Cargo fijo guardado / Fixed charge saved                                             | No pudimos guardar el cargo fijo                                                                    | Revisa los datos e inténtalo de nuevo.                                                    |
| Eliminar cargo fijo                                                      | Cargo fijo eliminado / Fixed charge deleted                                          | No pudimos eliminar el cargo fijo                                                                   | Inténtalo de nuevo en unos minutos.                                                       |
| Editar compra / avance                                                   | Compra guardada / Purchase saved · Avance guardado / Cash advance saved              | No pudimos guardar los cambios                                                                      | Revisa los datos e inténtalo de nuevo.                                                    |
| Eliminar compra / avance                                                 | Compra eliminada / Purchase deleted · Avance eliminado / Cash advance deleted        | No pudimos eliminar la compra / el avance                                                           | Inténtalo de nuevo en unos minutos.                                                       |
| Pago de tarjeta (hoja)                                                   | su confirmación actual (decisión 1)                                                  | No pudimos guardar tu pago                                                                          | Revisa los datos e inténtalo de nuevo.                                                    |
| Eliminar pago de tarjeta                                                 | Pago eliminado / Payment deleted                                                     | No pudimos eliminar el pago                                                                         | Inténtalo de nuevo en unos minutos.                                                       |
| Abono desde el préstamo (hoja)                                           | su confirmación actual (decisión 1)                                                  | No pudimos guardar tu abono                                                                         | Revisa los datos e inténtalo de nuevo.                                                    |
| Eliminar abono                                                           | Abono eliminado / Payment deleted                                                    | No pudimos eliminar el abono                                                                        | Inténtalo de nuevo en unos minutos.                                                       |
| Eliminar préstamo                                                        | Préstamo eliminado / Loan deleted                                                    | No pudimos eliminar el préstamo                                                                     | Inténtalo de nuevo en unos minutos.                                                       |
| Guardar límite                                                           | Límite guardado / Limit saved                                                        | No pudimos guardar el límite                                                                        | Revisa el valor e inténtalo de nuevo.                                                     |
| Quitar límite                                                            | Límite quitado / Limit removed                                                       | No pudimos quitar el límite                                                                         | Inténtalo de nuevo en unos minutos.                                                       |
| Crear o editar gasto fijo                                                | Gasto fijo guardado / Fixed expense saved                                            | No pudimos guardar tu gasto fijo                                                                    | Revisa los datos e inténtalo de nuevo.                                                    |
| Quitar gasto fijo del mes                                                | Gasto fijo quitado / Fixed expense removed                                           | No pudimos quitar el gasto fijo                                                                     | Inténtalo de nuevo en unos minutos.                                                       |
| Pagar gasto fijo                                                         | Pago guardado / Payment saved                                                        | No pudimos guardar tu pago                                                                          | Revisa los datos e inténtalo de nuevo.                                                    |
| Deshacer el pago                                                         | Pago deshecho / Payment undone                                                       | No pudimos deshacer el pago                                                                         | Inténtalo de nuevo en unos minutos.                                                       |
| Crear, editar, activar o desactivar ingreso recurrente                   | Ingreso recurrente guardado / Recurring income saved                                 | No pudimos guardar tu ingreso recurrente (el interruptor: No pudimos cambiar el ingreso recurrente) | Revisa los datos e inténtalo de nuevo. (interruptor: Inténtalo de nuevo en unos minutos.) |
| Eliminar ingreso recurrente                                              | Ingreso recurrente eliminado / Recurring income deleted                              | No pudimos eliminar el ingreso recurrente                                                           | Inténtalo de nuevo en unos minutos.                                                       |
| Preparar los ingresos recurrentes (antes de guardar, cambiar o eliminar) | (sin aviso propio)                                                                   | No pudimos actualizar tus ingresos recurrentes                                                      | Inténtalo de nuevo en unos minutos.                                                       |
| Guardar meta                                                             | Meta guardada. / Goal saved. (texto actual)                                          | No pudimos guardar tu meta                                                                          | Revisa el valor e inténtalo de nuevo.                                                     |
| Quitar meta                                                              | Meta quitada. / Goal removed. (texto actual)                                         | No pudimos quitar tu meta                                                                           | Inténtalo de nuevo en unos minutos.                                                       |
| Anotar ahorro                                                            | Ahorro guardado / Savings saved                                                      | No pudimos guardar tu ahorro                                                                        | Inténtalo de nuevo en unos minutos.                                                       |
| Borrar lo anotado                                                        | Anotación borrada / Record deleted                                                   | No pudimos borrar lo anotado                                                                        | Inténtalo de nuevo en unos minutos.                                                       |
| Guardar seguridad social                                                 | Configuración guardada. Se aplica también a los meses que ya pasaron. / texto actual | No pudimos guardar tu configuración                                                                 | Revisa los datos e inténtalo de nuevo.                                                    |
| Eliminar cuenta                                                          | Cuenta eliminada / Account deleted (decisión 4)                                      | No pudimos eliminar tu cuenta                                                                       | Inténtalo de nuevo en unos minutos.                                                       |

## Textos propios partidos

Cada texto que la app ya tiene se reparte en la ventana. El inglés se parte igual. «—» significa que no aparece «Qué puedes hacer:». Título según la acción: «No pudimos guardar», «eliminar», «quitar», «borrar», «deshacer» o «cambiar» (al borrar una tarjeta, siempre «No pudimos eliminarla»).

| Caso                                                   | Título             | Qué pasó                                                                                | Qué puedes hacer                                     |
| ------------------------------------------------------ | ------------------ | --------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| Alias de tarjeta repetido                              | guardar            | Ya tienes una tarjeta con ese alias.                                                    | Elige otro.                                          |
| Tarjeta con compras o pagos                            | eliminarla         | Esta tarjeta ya tiene compras o pagos registrados.                                      | Elimínalos primero para poder eliminarla.            |
| Tarjeta que ya no existe (editar, cargo fijo, pago)    | guardar            | Esta tarjeta ya no existe.                                                              | —                                                    |
| Tarjeta que ya no existe (al registrar, móvil)         | guardar            | Esta tarjeta ya no existe.                                                              | Vuelve atrás y elige otra.                           |
| Tarjeta que ya no existe (al registrar, escritorio)    | guardar            | Esa tarjeta ya no existe.                                                               | Elige otra.                                          |
| Tarjeta o categoría que ya no existe                   | guardar            | La tarjeta o la categoría que elegiste ya no existe.                                    | Vuelve atrás y elige otra.                           |
| Categoría que ya no existe (al registrar, móvil)       | guardar            | Esta categoría ya no existe.                                                            | Vuelve atrás y elige otra.                           |
| Categoría que ya no existe (al registrar, escritorio)  | guardar            | Esa categoría ya no existe.                                                             | Elige otra.                                          |
| Categoría que ya no existe (al editar algo que la usa) | guardar            | Esta categoría ya no existe.                                                            | Elige otra.                                          |
| La categoría que se edita o limita ya no existe        | guardar            | Esta categoría ya no existe.                                                            | —                                                    |
| Nombre de categoría repetido                           | guardar            | Ya existe una categoría con ese nombre.                                                 | Prueba con otro.                                     |
| Cargo fijo que ya no existe                            | guardar            | Este cargo fijo ya no existe.                                                           | —                                                    |
| Compra / avance que ya no existe                       | guardar            | Esta compra ya no existe. / Este avance ya no existe.                                   | —                                                    |
| Movimiento que ya no existe                            | guardar            | Este movimiento ya no existe.                                                           | —                                                    |
| Movimiento de tarjetas o deudas                        | guardar / eliminar | Este movimiento viene de tarjetas o deudas y no se puede cambiar aquí. / eliminar aquí. | —                                                    |
| Mes sin meta                                           | guardar            | Ese mes ya no tiene meta, así que no se puede anotar el ahorro.                         | —                                                    |
| Meta que ya no existe                                  | guardar            | Esta meta ya no existe.                                                                 | Vuelve a guardarla para crearla de nuevo.            |
| Meta ya creada en otro lado                            | guardar            | Ya tienes una meta para este mes. Te mostramos la que está guardada.                    | —                                                    |
| Meta con ahorro anotado                                | quitar             | Ya anotaste ahorro en este mes, así que la meta no se puede quitar.                     | Borra primero lo anotado.                            |
| Préstamo de una deuda con abonos                       | eliminar           | Esta deuda ya tiene abonos, así que no se puede eliminar ninguno de sus préstamos.      | Elimina primero sus abonos.                          |
| Borrar un abono reabriría una deuda repetida           | eliminar           | Ya tienes otra deuda activa con esta persona, así que no se puede volver a abrir esta.  | Salda o elimina primero la otra.                     |
| Otro interés con la misma persona                      | guardar            | Ya le debes a esta persona con otro interés.                                            | Vuelve atrás y elígela en la lista para conservarlo. |
| Dos préstamos a la vez                                 | guardar            | Se estaba guardando otro préstamo de esta persona.                                      | Inténtalo de nuevo.                                  |
| Abono mayor que la deuda                               | guardar            | Ese abono es más de lo que debes.                                                       | Revisa el valor e inténtalo con uno menor.           |
| Abono anterior al préstamo                             | guardar            | El abono no puede ser anterior al préstamo (fecha).                                     | —                                                    |
| Deuda ya pagada                                        | guardar            | Esta deuda ya está pagada: no necesita más abonos.                                      | —                                                    |
| Préstamo que ya no existe                              | guardar            | Este préstamo ya no existe.                                                             | —                                                    |
| Gasto fijo que ya no existe                            | guardar            | Este gasto fijo ya no existe.                                                           | —                                                    |
| Gasto fijo ya pagado                                   | guardar            | Este gasto fijo ya está pagado.                                                         | Para cambiar el pago, primero deshazlo.              |
| Gasto ya usado en otro pago                            | guardar            | Con este gasto ya pagaste otro gasto fijo.                                              | Elige otro o registra uno nuevo.                     |
| Movimiento / compra elegida que ya no existe           | guardar            | Este movimiento ya no existe. / Esta compra ya no existe.                               | Elige otro. / Elige otra.                            |
| Ingreso recurrente que ya no existe                    | guardar o cambiar  | Este ingreso recurrente ya no existe.                                                   | —                                                    |
| Todavía se está guardando                              | guardar            | Tu (cosa) todavía se está guardando.                                                    | Espera unos segundos e inténtalo de nuevo.           |

## RF-06 — El resultado de guardar y eliminar

### CA-RF06-227 — Aviso breve al guardar

- **Dado** una acción de guardar o editar de la tabla que tiene aviso breve
- **Cuando** el backend la acepta
- **Entonces** la hoja se cierra como hoy y ve abajo el chulo con el texto de éxito de esa acción, en su idioma

### CA-RF06-228 — Aviso breve al eliminar, quitar, borrar o deshacer

- **Dado** una acción de eliminar de la tabla, ya confirmada
- **Cuando** el backend la acepta o contesta que eso ya no existe (404)
- **Entonces** ve el aviso breve de esa acción, sin ventana de fallo

### CA-RF06-229 — El aviso se quita solo y no estorba

- **Dado** un aviso breve a la vista
- **Cuando** pasan 4 segundos
- **Entonces** desaparece sin tocar nada; mientras se ve no tiene botones ni bloquea lo de debajo, sigue visible aunque cambie la pantalla y, si llega otro, lo reemplaza (decisión 3)

### CA-RF06-230 — El aviso se anuncia y respeta «reducir movimiento»

- **Dado** un lector de pantalla o «reducir movimiento» activado
- **Cuando** aparece el aviso breve
- **Entonces** el lector lo anuncia sin mover el foco y, con «reducir movimiento», aparece y desaparece sin animación

### CA-RF06-231 — Sin cambios o ya guardado, no hay aviso breve

- **Dado** una edición sin cambios, o una respuesta repetida en un formulario que ya muestra «Ya se había guardado. No creamos otro.» (ingreso, egreso, compra, avance, préstamo, abono, pago de tarjeta, cargo fijo nuevo, gasto fijo nuevo y su pago, ingreso recurrente nuevo)
- **Cuando** el usuario toca «Guardar»
- **Entonces** no ve aviso breve: pasa lo mismo que hoy. Los demás (tarjeta, categoría, meta) muestran su aviso breve normal

### CA-RF06-232 — Ventana cuando el servidor no deja

- **Dado** una acción de la tabla
- **Cuando** falla sin un texto propio: 500, 4xx sin `code`, o `VALIDATION_ERROR`, `HTTP_ERROR`, `ROUTE_NOT_FOUND` o `CATEGORY_IS_DEFAULT`
- **Entonces** ve la ventana con el título y la acción de la tabla del inventario y «Entendido», nunca el `message` del servidor; ya no hay texto rojo junto a «Guardar». Si había confirmación de borrar, se cierra (ante este y cualquier otro fallo)

### CA-RF06-233 — Casos con texto propio

- **Dado** un caso que hoy ya tiene su texto (tarjeta con compras o pagos, nombre repetido, abono mayor que la deuda, préstamo con abonos, «ya no existe» al editar, etc.)
- **Cuando** ocurre
- **Entonces** ve la ventana con el título, «qué pasó» y «Qué puedes hacer:» de la tabla de textos propios, y «Entendido». Ejemplo: «No pudimos eliminarla» · «Esta tarjeta ya tiene compras o pagos registrados.» · «Qué puedes hacer:» «Elimínalos primero para poder eliminarla.»

### CA-RF06-234 — Casos que solo explica el servidor

- **Dado** un 4xx con `code` del que la app no tiene texto (fuera de los de CA-RF06-232), con el dispositivo en español
- **Cuando** llega
- **Entonces** la ventana muestra el `message` como «qué pasó» y el `action` bajo «Qué puedes hacer:» (sin `action`, sin esa parte); en inglés muestra el texto general de la tabla

### CA-RF06-235 — La ventana la cierra la persona

- **Dado** la ventana de fallo sobre una hoja o una pantalla
- **Cuando** el usuario toca «Entendido» (o «Cerrar») o usa «atrás» de Android
- **Entonces** se cierra solo la ventana, la hoja sigue abierta con todo lo escrito y no se envía nada; tocar fuera o esperar no la cierra

### CA-RF06-236 — Sin conexión ofrece reintentar

- **Dado** una acción de la tabla
- **Cuando** no hay respuesta del servidor (sin internet, o el arranque de Render)
- **Entonces** ve el título «No pudimos guardar» (o el que toque según la tabla de textos propios), «No hay conexión con el servidor.», «Revisa tu internet.», «Reintentar» y «Cerrar»; si la acción envía algo escrito, también «Lo que escribiste sigue ahí.»

> Textos en inglés: «We couldn't save» (delete / remove / undo) · «We can't reach the server.» · «Check your internet connection.» · «What you wrote is still there.» · «Try again» · «Close» · «Got it» · «What you can do:».

### CA-RF06-237 — Reintentar es volver a tocar «Guardar»: no duplica

- **Dado** un guardado que falló sin conexión
- **Cuando** el usuario toca «Reintentar»
- **Entonces** pasa lo mismo que al volver a tocar «Guardar»: se envía lo que está en pantalla con las reglas de clave ya aprobadas (CA-RF06-148 a 155; pasadas 23 horas, clave nueva), con los mismos avisos; un ingreso recurrente cuyo día es hoy vuelve a mostrar «Hoy es el día de este ingreso» (CA-RF06-165). Si sale bien ve el éxito de esa acción

### CA-RF06-238 — Reintentar un borrado no vuelve a preguntar

- **Dado** un borrado (quitar, borrar o deshacer) ya confirmado que falló sin conexión
- **Cuando** el usuario toca «Reintentar»
- **Entonces** se envía de nuevo sin repetir la confirmación; un 404 cuenta como eliminado

### CA-RF06-239 — Doble toque y espera al reintentar

- **Dado** la ventana sin conexión
- **Cuando** el usuario toca «Reintentar» dos veces seguidas y el servidor tarda
- **Entonces** se envía una sola petición, ve el indicador, no puede tocar nada más y «atrás» no cierra; si vuelve a fallar, ve otra vez la ventana

### CA-RF06-240 — La ventana y el aviso se ven en iPhone con una hoja abierta

- **Dado** el móvil con una hoja abierta (también después de confirmar un borrado desde ella)
- **Cuando** aparece la ventana de fallo, o un aviso breve mientras la hoja sigue abierta (categoría creada desde la hoja)
- **Entonces** está dentro de la ventana de la hoja, no en una segunda ventana al lado (como en CA-RF06-219)
- **Y** lo mismo con la hoja «Más», la de «+» o «¿Seguro que quieres cancelar?» abiertos

> Agregado en refuerzo: la hoja «Más», la de «+» y el diálogo de cancelar (#181).

### CA-RF06-241 — La ventana es accesible

- **Dado** la ventana de fallo abierta
- **Cuando** se usa un lector de pantalla
- **Entonces** la anuncia, solo alcanza lo de la ventana y sus botones se llaman «Entendido», «Reintentar» y «Cerrar», con 44 px o más

### CA-RF06-242 — Sesión vencida

- **Dado** cualquier acción de la tabla, o un aviso breve o una ventana a la vista
- **Cuando** el backend contesta 401 o la sesión vence
- **Entonces** no hay ventana ni aviso nuevos, desaparecen los que hubiera y vuelve al inicio de sesión como hoy

### CA-RF06-243 — La clave ocupada no abre ventana

- **Dado** un formulario con el aviso «Puede que ya se haya guardado»
- **Cuando** el servidor responde 422 `IDEMPOTENCY_KEY_REUSED`
- **Entonces** ve solo lo que pide CA-RF06-151, sin ventana ni aviso breve

### CA-RF06-244 — Ingresos recurrentes: reintentar repite toda la acción

- **Dado** que falló la preparación previa al guardar, cambiar o eliminar
- **Cuando** el usuario reintenta
- **Entonces** se vuelve a preparar con una clave nueva y, solo si sale bien, se hace el cambio. En el interruptor de la lista, la ventana trae «Reintentar» y «Cerrar» también con un 500 (CA-RF44-F07); en la hoja, con un 500 trae «Entendido» y se reintenta tocando otra vez el botón

### CA-RF06-245 — Salir mientras se guarda

- **Dado** un guardado en curso y el usuario que se va a otra pantalla
- **Cuando** llega la respuesta
- **Entonces** si salió bien ve el aviso breve igual; si falló ve la ventana solo con «Entendido»
- **Y** si la hoja o la pantalla se cierra después del fallo, con la ventana a la vista o en cola, queda solo «Entendido»: nada se envía desde algo cerrado

> Agregado en refuerzo: cerrar después del fallo.

### CA-RF06-246 — Dos fallos a la vez

- **Dado** dos acciones en curso (por ejemplo, dos interruptores)
- **Cuando** fallan las dos
- **Entonces** ve una sola ventana; al cerrarla aparece la segunda

### CA-RF06-247 — El éxito ya no queda dentro del formulario

- **Dado** la meta de ahorro o la seguridad social
- **Cuando** guarda bien
- **Entonces** «Meta guardada.» o «Configuración guardada. Se aplica también a los meses que ya pasaron.» aparece solo en el aviso breve, no dentro del formulario («No hay cambios por guardar.» sigue donde está)

## Lo que no se repite aquí

- Indicador de carga y doble toque en «Guardar» y «Eliminar»: criterios de cada módulo.
- «Puede que ya se haya guardado» (criteria/16): se mantiene donde está, debajo de la ventana.
- No hay estados vacíos nuevos.

## Decisiones

Aprobadas por el desarrollador el 2026-12-31.

1. Pagar una tarjeta y abonar desde el préstamo conservan su pantalla con las cifras, sin aviso breve.
2. Se actualizan las pruebas ya aprobadas que cambian por estos criterios, solo en lo que cambia. Reemplazan en parte: CA-RF06-150, CA-RF06-222, CA-RF44-F22, CA-RF44-F07 y los criterios que dejaban abierta la confirmación de borrar o el texto de éxito dentro del formulario (cada uno lleva su nota).
3. El aviso breve dura 4 segundos.
4. Al eliminar la cuenta se ve «Cuenta eliminada» en el inicio de sesión.
5. Sin conexión, «Reintentar» también al editar y al eliminar. Con otros fallos, solo «Entendido» (salvo CA-RF06-244).
6. En la tarjeta se mantiene el texto de la app, «compras o pagos».

## Lo que fijan las pruebas

- `components/common/feedback.tsx` exporta `FeedbackProvider`. `app/_layout.tsx` envuelve la app con él, dentro de `SessionProvider`. Debe poder pintarse solo, sin `SessionProvider` ni router alrededor. El estado vive en el proveedor: nada se arrastra de un pintado a otro. Las pruebas envuelven cada `render` con él (`__tests__/setup/avisos.ts`).
- Aviso breve: `testID="toast"`, con el texto; sin botones y sin `Modal`; `accessibilityLiveRegion="polite"` (o `aria-live`) y `AccessibilityInfo.announceForAccessibility(texto)`. Si se anima, con `Animated` de React Native y duración 0 con «reducir movimiento».
- Ventana de fallo: `testID="failure-window"`, con `accessibilityViewIsModal`; el título con `role="alert"`; botones «Entendido», o «Reintentar» y «Cerrar», de 44 px o más (`min-h-11` o más alto). Sin hoja abierta es un `Modal` con `onRequestClose` («atrás» de Android). Con una hoja abierta, la ventana y el aviso van dentro del `Modal` de la hoja, una sola vez. Tocar fuera no la cierra.
- Al cambiar la persona de `useSessionUserId()` (sesión vencida) se quitan el aviso y la ventana. «Cuenta eliminada» sí se ve después de salir.
- Mientras se reintenta hay un indicador de carga.
