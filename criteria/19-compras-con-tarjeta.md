# Criterios de aceptación — 19. Tarjetas de crédito: ver, editar y eliminar compras y avances (issue #163)

Estado: Aprobado 2026-12-29 (por delegación del desarrollador)

Cubre RF-33 en la parte de compras con tarjeta y avances en efectivo (las tarjetas y los cargos fijos ya se editan y eliminan). Aquí solo se verifica qué ve el usuario, qué se pide al backend y cómo se explican los errores. **El frontend no calcula nada (RNF-11):** la cuota, la deuda, el próximo pago y el mes del detalle salen del backend; la pantalla solo redondea al peso al mostrar.

**Decisiones ya aprobadas por el desarrollador:**
- El detalle de la tarjeta tiene un botón «Ver compras» (como «Ver cargos fijos») que abre la lista de todas las compras y avances, las más recientes primero (el orden lo da el backend). Figma no tiene marco para la lista ni para editar: se sigue la pantalla de cargos fijos.
- Tocar una fila abre su edición con todos los campos a la vista: descripción, categoría (solo de egresos), valor, cuotas, mes del primer pago y fecha. El avance no lleva categoría. No hay cuota estimada mientras se edita (la compra conserva la tasa con que se registró).
- Eliminar pide confirmación y explica lo que se deshace.
- El enlace «Ver en la tarjeta» tras registrar queda fuera.

**Contrato:** `coordination/contracts/compras.md` y `errores.md`. `GET /cards/:cardId/purchases` (sin filtros, sin paginación), `PATCH` y `DELETE /cards/:cardId/purchases/:id`. Sin `Idempotency-Key` en editar ni eliminar. En un avance, editar descripción, valor o fecha actualiza el dinero recibido y eliminarlo lo borra; enviar `categoryId` es `400`. Los pagos de la tarjeta no cambian y no impiden editar ni eliminar. Si la compra pagó un gasto fijo, al eliminarla vuelve a quedar pendiente. Todo eso lo hace el backend.

**Interfaz pública** (queda aprobada con estos criterios):
- Pantalla nueva: ruta `/cards/[id]/purchases` (`app/cards/[id]/purchases.tsx`), protegida por sesión, con `id` y `name` como parámetros.
- Adaptador, en `lib/api/cards.ts`: `listCardPurchases(cardId)`, `updatePurchase(cardId, purchaseId, changes)` y `deletePurchase(cardId, purchaseId)`. `listPurchases` (la del presupuesto, solo compras) no cambia.

**Fuera de este paquete:** registrar compras o avances desde la lista, filtros por tipo o mes, la vista de una sola compra (`GET …/:id` no se usa: el formulario abre con los datos de la lista), versión de escritorio propia (Figma no la tiene), y los colores y medidas en claro y oscuro (revisión visual).

**Textos nuevos (es / en).** Todos viven en el diccionario y siguen el idioma del dispositivo.

| Uso | Español | Inglés |
|---|---|---|
| Botón del detalle | Ver compras | View purchases |
| Título o subtítulo de la lista | Compras y avances | Purchases and cash advances |
| Indicador de carga | Cargando tus compras | Loading your purchases |
| Cuotas en la fila | 12 cuotas de $ 119.802 / 1 cuota de $ 80.000 | 12 installments of $ 119.802 / 1 installment of $ 80.000 |
| Categoría sin nombre a la vista | Elegir | Choose |
| Aviso al eliminar una tarjeta con compras o pagos | Esta tarjeta ya tiene compras o pagos registrados. Elimínalos primero para poder eliminarla. | This card already has purchases or payments. Delete them first to delete the card. |
| Lista vacía | Esta tarjeta no tiene compras ni avances. | This card has no purchases or cash advances. |
| Falla al cargar | No pudimos cargar las compras. Inténtalo de nuevo en unos minutos. | We couldn't load the purchases. Please try again in a few minutes. |
| Título de la edición | Editar compra / Editar avance | Edit purchase / Edit cash advance |
| Campos | Descripción, Categoría, Valor, Número de cuotas, Mes del primer pago, Fecha | Description, Category, Amount, Number of installments, First payment month, Date |
| Descripción vacía | Escribe una descripción. | Enter a description. |
| Falla al guardar | No pudimos guardar los cambios. Revisa los datos e inténtalo de nuevo. | We couldn't save your changes. Check the details and try again. |
| Ya no existe | Esta compra ya no existe. / Este avance ya no existe. | This purchase no longer exists. / This cash advance no longer exists. |
| Categoría borrada | Esta categoría ya no existe. Elige otra. | This category no longer exists. Choose another one. |
| Botón de eliminar | Eliminar compra / Eliminar avance | Delete purchase / Delete cash advance |
| Pregunta | ¿Eliminar esta compra? / ¿Eliminar este avance? | Delete this purchase? / Delete this cash advance? |
| Detalle (compra) | Nevera · $ 1.254.700. Si con esta compra pagaste un gasto fijo, ese gasto volverá a quedar pendiente. Esta acción no se puede deshacer. | Nevera · $ 1.254.700. If you paid a fixed expense with this purchase, that expense will go back to pending. This can't be undone. |
| Detalle (avance) | Arreglo del carro · $ 500.000. También se quita el dinero recibido de tus movimientos. Esta acción no se puede deshacer. | Arreglo del carro · $ 500.000. The money received is also removed from your transactions. This can't be undone. |
| Falla al eliminar | No pudimos eliminar la compra. / el avance. Inténtalo de nuevo en unos minutos. | We couldn't delete the purchase. / the cash advance. Please try again in a few minutes. |

(Los montos usan puntos de miles en los dos idiomas, como en el resto de la app.)

**Cómo se anuncian los campos:** "Descripción", "Monto en pesos" (bajo el rótulo "Valor", como los demás montos), "Número de cuotas", "Categoría, <nombre>" y "Fecha, <dd/mm/aaaa>"; el mes usa "Mes anterior" y "Mes siguiente".

**Descripción del sistema:** cuando la descripción es la que puso la app ("Avance en efectivo" o el nombre de una categoría general), la fila, la confirmación de eliminar y el campo la muestran traducida, como en el detalle de la tarjeta. Una descripción que no se tocó nunca se envía.

**Ejemplos.** Tarjeta "Visa Bancolombia". Compra "Nevera": `value` 1254700, 12 cuotas, `installment` 119802,1331718775, `date` 2026-11-15, `firstPayment` 2026-12, categoría "Hogar". Avance "Arreglo del carro": `value` 500000, 6 cuotas, `installment` 89741,0851, `date` 2026-11-10, `firstPayment` 2026-12. Hoy es 19 de noviembre de 2026.

---

## RF-33 — Entrada y lista

### CA-RF33-01 — «Ver compras» en el detalle de la tarjeta

- **Dado** el detalle de "Visa Bancolombia" ya cargado
- **Cuando** toco «Ver compras», una o dos veces seguidas
- **Entonces** voy una sola vez a `/cards/[id]/purchases` con el `id` y el nombre de la tarjeta, sin enviar nada al backend.
- **Y** al volver de la lista, «Ver compras» navega otra vez.
- **Y** el botón está aunque la tarjeta no tenga compras; no se ve mientras cargan los datos de la tarjeta ni si la tarjeta ya no existe (igual que «Ver cargos fijos»).

### CA-RF33-02 — Solo con sesión

- **Dado** que no hay sesión
- **Cuando** se arma la navegación
- **Entonces** la lista no está disponible y la app lleva al inicio de sesión; con sesión, sí.

### CA-RF33-03 — Mientras carga

- **Dado** que el backend aún no responde (por ejemplo, el arranque de Render, RNF-02)
- **Cuando** abro la lista
- **Entonces** veo el título "Visa Bancolombia", el subtítulo "Compras y avances", «Volver» y el indicador "Cargando tus compras"; no veo filas, ni el texto de vacío, ni un error.
- **Y** la lista se pide una sola vez, sin filtros.
- **Y** si la ruta no trae el nombre de la tarjeta, el título es "Compras y avances", sin subtítulo.

### CA-RF33-04 — Todas las compras y avances, en el orden del backend

- **Dado** que el backend responde con varias compras y avances
- **Cuando** termina de cargar
- **Entonces** veo una fila por cada uno, en el orden en que llegaron (la pantalla no reordena ni filtra).

### CA-RF33-05 — Qué dice cada fila

- **Dado** los ejemplos "Nevera" y "Arreglo del carro"
- **Cuando** veo la lista
- **Entonces** la compra dice "Nevera", "12 cuotas de $ 119.802 · 15 de noviembre de 2026" y "$ 1.254.700"; el avance, "Arreglo del carro", "6 cuotas de $ 89.741 · 10 de noviembre de 2026", "$ 500.000" y la marca "Avance en efectivo".
- **Y** con 1 cuota dice "1 cuota de $ …"; la de hoy dice "Hoy"; los montos van en pesos enteros y la cuota es la del backend, aunque no cuadre con el valor.
- **Y** un avance cuya descripción es la del sistema ("Avance en efectivo") no repite la marca; en inglés esa descripción se ve como "Cash advance", y una que es el nombre de una categoría general ("Alimentación"), como "Food".
- **Y** cada fila es un botón que se lee como una sola frase, mide al menos 44 px de alto y muestra completa una descripción larga, también sin espacios.

> Decidido (D5): cada fila muestra, en ese orden, la descripción, las cuotas con su valor y la fecha, el valor total y la marca de avance; sin categoría ni meses de pago.

### CA-RF33-06 — Sin compras

- **Dado** que el backend responde `{ items: [] }`
- **Cuando** termina de cargar
- **Entonces** veo "Esta tarjeta no tiene compras ni avances." sin filas, sin error y sin botón de agregar.

> Decidido (D6): sin botón de agregar; registrar sigue entrando por «Registrar egreso» y «Avance en efectivo».

### CA-RF33-07 — Falla al cargar y reintentar

- **Dado** que la lista falla
- **Cuando** termina la consulta
- **Entonces** con `500` veo "No pudimos cargar las compras. Inténtalo de nuevo en unos minutos."; sin conexión (o `502`/`503` que no es JSON), "No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo."; en ambos con «Reintentar», que vuelve a mostrar el indicador y a pedir la lista.

### CA-RF33-08 — La tarjeta ya no existe

- **Dado** que la lista responde `404` (tarjeta inexistente o de otra persona)
- **Cuando** termina la consulta
- **Entonces** veo "Esta tarjeta ya no existe." sin «Reintentar» y sin filas; «Volver» sigue disponible.

### CA-RF33-09 — Sesión vencida

- **Dado** la lista, la edición o la confirmación de eliminar abiertas
- **Cuando** el backend responde `401`
- **Entonces** la sesión se cierra y la app vuelve al inicio de sesión, sin un aviso propio.

## RF-33 — Editar

### CA-RF33-10 — Tocar una compra abre su edición

- **Dado** la lista con "Nevera"
- **Cuando** toco su fila
- **Entonces** se abre "Editar compra" con todos los campos a la vista y ya llenos: "Descripción" (Nevera), "Categoría" (Hogar), "Valor" ($ 1.254.700), "Número de cuotas" (12), "Mes del primer pago" (diciembre 2026) y "Fecha" (15/11/2026), y los botones «Guardar cambios» y «Eliminar compra».
- **Y** «Volver» cierra sin enviar nada, aunque haya cambiado campos.
- **Y** no se pide la compra otra vez ni la cuota estimada, y no se ve "Cuota estimada" ni ningún valor de cuota en el formulario, tampoco al cambiar valor, cuotas o mes.

> Decidido (D7): la cuota que calcula el backend se ve solo en la fila de la lista; no está en el formulario.

> Decidido (D8): "Número de cuotas" es un campo para escribir (solo dígitos, máximo dos), no las opciones 1, 3, 6, 12 y "Otra" del registro.

### CA-RF33-11 — El avance no lleva categoría

- **Dado** la lista con "Arreglo del carro"
- **Cuando** toco su fila
- **Entonces** se abre "Editar avance" con los mismos campos **menos** "Categoría", y los botones «Guardar cambios» y «Eliminar avance».

### CA-RF33-12 — La categoría es solo de egresos

- **Dado** la edición de una compra
- **Cuando** toco "Categoría"
- **Entonces** se abre el mismo selector de categorías de editar un movimiento, pidiendo solo las de egreso, con la actual marcada; al elegir otra se cierra y el campo dice su nombre.

### CA-RF33-13 — Sin el nombre de la categoría, el resto se puede editar

- **Dado** que las categorías aún no llegan, fallaron o no incluyen la de la compra
- **Cuando** abro la edición
- **Entonces** el campo dice "Elegir" ("Categoría, Elegir") y los demás campos están llenos y se pueden cambiar; al abrir "Categoría" veo el indicador o el aviso con «Reintentar».
- **Y** cuando las categorías llegan, el campo dice el nombre.
- **Y** si guardo sin elegir categoría, no se envía `categoryId` y la compra conserva la suya.

### CA-RF33-14 — Guardar envía solo lo que cambió

- **Dado** la edición de "Nevera"
- **Cuando** cambio la descripción, la categoría, el valor, las cuotas, el mes del primer pago (con «Mes anterior» y «Mes siguiente») o la fecha (en el calendario) y toco «Guardar cambios»
- **Entonces** se llama una vez a `updatePurchase` con solo los campos cambiados (`description` sin espacios en los extremos, `categoryId`, `value`, `installments`, `firstPayment` como `YYYY-MM`, `date` como `YYYY-MM-DD`), sin `type`, `installment`, tasa ni ningún otro.
- **Y** en un avance nunca se envía `categoryId`.
- **Y** una descripción que no toqué no se envía, tampoco la del sistema que se ve traducida.
- **Y** con un valor guardado de 1254700,5 el campo muestra "$ 1.254.701": guardar sin tocar no envía nada, cambiar solo la descripción envía solo la descripción y volver a escribir ese mismo número no envía `value`.
- **Y** un mes del primer pago anterior al mes de la compra se muestra tal cual, se puede mover sin tope y no se envía si no cambia.

### CA-RF33-15 — Guardar sin cambios

- **Dado** la edición sin cambios (o con los mismos valores de antes)
- **Cuando** toco «Guardar cambios»
- **Entonces** la hoja se cierra sin enviar nada.

### CA-RF33-16 — Validaciones antes de enviar

- **Dado** la edición abierta
- **Cuando** toco «Guardar cambios» con la descripción vacía o solo espacios, el valor vacío o en cero, o las cuotas vacías, en 0 o en más de 60
- **Entonces** veo "Escribe una descripción.", "Escribe un valor mayor que cero." o "Las cuotas van de 1 a 60.", anunciado como alerta, y no se envía nada; al corregir el campo el aviso se va.
- **Y** la descripción no admite más de 200 caracteres.

### CA-RF33-17 — Al guardar, la lista muestra lo nuevo

- **Dado** un cambio válido
- **Cuando** el backend responde `200`
- **Entonces** la hoja se cierra, la lista se vuelve a pedir y la fila muestra lo que responde el backend (incluida la cuota nueva); no hay filas repetidas.

### CA-RF33-18 — Mientras guarda

- **Dado** que el backend aún no responde al guardar
- **Cuando** toco «Guardar cambios» varias veces, o intento escribir, elegir, eliminar o salir
- **Entonces** hay una sola solicitud, el botón muestra un indicador sin perder su nombre, y campos, selectores, «Eliminar» y «Volver» (y el atrás de Android o tocar fuera) no hacen nada (como `16-duplicados-formularios.md`, CA-RF06-160 a 162).

### CA-RF33-19 — Falla al guardar

- **Dado** un cambio hecho
- **Cuando** el guardado falla
- **Entonces** con `400` de validación o `500` veo "No pudimos guardar los cambios. Revisa los datos e inténtalo de nuevo." y sin conexión el texto de conexión; la hoja sigue abierta con lo escrito y al volver a guardar se reintenta.
- **Y** no veo mensajes técnicos del backend.
- **Y** tras un fallo sin respuesta o `5xx` (puede que el servidor sí lo haya guardado), al cerrar la hoja, con «Volver» o guardando sin cambios, la lista se vuelve a pedir; el detalle se vuelve a pedir al regresar (CA-RF33-27).

### CA-RF33-20 — La compra o la categoría ya no existen

- **Dado** la edición abierta
- **Cuando** al guardar el backend responde `404` `PURCHASE_NOT_FOUND`
- **Entonces** veo "Esta compra ya no existe." (en un avance, "Este avance ya no existe.") y la lista de abajo se vuelve a pedir sin esa fila.
- **Y** con `CARD_NOT_FOUND` veo "Esta tarjeta ya no existe."
- **Y** tras cualquiera de los dos, «Guardar cambios» y «Eliminar» quedan deshabilitados: solo «Volver».
- **Y** con `CATEGORY_NOT_FOUND` veo "Esta categoría ya no existe. Elige otra.", la hoja sigue abierta con lo escrito y puedo elegir otra y guardar.

## RF-33 — Eliminar

### CA-RF33-21 — Eliminar una compra pide confirmación

- **Dado** la edición de "Nevera"
- **Cuando** toco «Eliminar compra»
- **Entonces** veo "¿Eliminar esta compra?", el detalle de la tabla (con la descripción y el valor **guardados**, no los escritos sin guardar) y los botones «Cancelar» y «Eliminar»; todavía no se envía nada.
- **Y** «Cancelar» cierra el diálogo y deja la edición como estaba.

### CA-RF33-22 — Eliminar un avance avisa del dinero recibido

- **Dado** la edición de "Arreglo del carro"
- **Cuando** toco «Eliminar avance»
- **Entonces** veo "¿Eliminar este avance?" y el detalle que avisa que también se quita el dinero recibido; no menciona gastos fijos.

### CA-RF33-23 — Confirmar elimina y actualiza la lista

- **Dado** el diálogo abierto
- **Cuando** toco «Eliminar» y el backend responde `204`
- **Entonces** se llamó una vez a `deletePurchase`, se cierran el diálogo y la hoja, la lista se vuelve a pedir y ya no muestra la fila; si era la última, veo el texto de vacío.
- **Y** si al volver a pedirla (tras guardar o eliminar) la lista falla, veo el aviso de carga con «Reintentar», sin las filas viejas.

### CA-RF33-24 — Mientras elimina

- **Dado** que el backend aún no responde al eliminar
- **Cuando** toco «Eliminar» varias veces o intento cancelar o salir
- **Entonces** hay una sola solicitud, el botón muestra un indicador y «Cancelar», el atrás de Android y lo que está detrás no hacen nada.

### CA-RF33-25 — Falla al eliminar

- **Dado** el diálogo abierto
- **Cuando** el backend responde `500` o no hay conexión
- **Entonces** el diálogo sigue abierto con "No pudimos eliminar la compra. Inténtalo de nuevo en unos minutos." (en un avance, "el avance") o el texto de conexión, anunciado como alerta, y puedo volver a intentarlo o cancelar.
- **Y** si cancelo y cierro la hoja, la lista se vuelve a pedir (puede que sí se haya eliminado).

### CA-RF33-26 — Ya estaba eliminada

- **Dado** el diálogo abierto
- **Cuando** el backend responde `404`
- **Entonces** se trata como eliminada: se cierran el diálogo y la hoja y la lista se vuelve a pedir, sin aviso de error.

## RF-33 — Lo que cambia en otras pantallas

### CA-RF33-27 — El detalle se ve actualizado al volver

- **Dado** que desde el detalle abrí «Ver compras» y edité o eliminé una
- **Cuando** vuelvo al detalle
- **Entonces** se piden de nuevo la tarjeta, la proyección y los pagos del mes que estaba viendo, y veo la deuda, el próximo pago, las cifras del mes y sus cuotas tal como responden ahora.

## Transversales

### CA-RF33-28 — Palabras sencillas, inglés y accesibilidad

- **Dado** la lista, la edición y la confirmación
- **Cuando** las veo en español o en inglés (según el dispositivo)
- **Entonces** los textos son los de la tabla, sin códigos ni términos técnicos ("PURCHASE", "CASH_ADVANCE", "firstPayment", "404"); las descripciones que escribí no se traducen.
- **Y** los campos se anuncian con su nombre, los avisos como alerta, y los botones miden al menos 44 px.

## RF-24 — Eliminar una tarjeta con compras

El aviso cambia (D9) y reemplaza el texto de CA-RF24-F44 (`05-tarjetas-pantallas.md`): con `409` `CARD_HAS_PURCHASES` o `CARD_HAS_PAYMENTS` veo "Esta tarjeta ya tiene compras o pagos registrados. Elimínalos primero para poder eliminarla."
