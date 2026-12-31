# Criterios de aceptación — Registro de movimientos en escritorio (formulario combinado) · issue #125

Estado: Aprobado (2026-12-23, por delegación del desarrollador en el arquitecto). Paquete #125, modo aislado (maneja dinero).

Cumple RNF-05 (la misma interfaz en web de escritorio, Android e iOS), RNF-04 (lenguaje cotidiano) y RNF-11 (el frontend no calcula: la cuota estimada la entrega el backend). Diseño: Figma «Aequo — Design System», marco «Registrar movimiento — Escritorio» (132:278); captura en `docs/ui/figma/register-desktop-132-278.jpg`.

**Numeración:** serie CA-RNF05, desde el 135 (127 a 134: Reportes).

Hoy, `/new-transaction?type=INCOME|EXPENSE` muestra el flujo guiado de cinco pasos (valor, categoría, método, fecha y nota con el resumen; con tarjeta de crédito, además, tarjeta y cuotas) en cualquier ancho. Los criterios de ese flujo (`02-registro.md`, `02-registro-idempotencia.md`, `05-compra-con-tarjeta.md`) **no cambian**: aquí solo se dice cómo se ve y se usa en escritorio. Lo que se envía al backend no cambia.

## Decisiones (tomadas por el arquitecto, por delegación, el 2026-12-23)

- **D1 — Decidido.** Escritorio = ancho de 768 px o más. En móvil el registro queda como hoy, por pasos (pruebas de no regresión).
- **D2 — Decidido.** En escritorio, `/new-transaction?type=INCOME|EXPENSE` muestra UN formulario combinado con todo a la vista. Título «Registrar movimiento» y, junto a él, las fichas «+ Ingreso» y «− Egreso»; la del tipo actual aparece elegida y tocar la otra abre ese tipo con `router.replace` (como los botones de la barra lateral). No hay selector de tipo que cambie lo escrito: la entrada fija el tipo. Un tipo inválido o ausente redirige a «/».
- **D3 — Decidido.** Orden en pantalla: «Valor» (campo de monto), «Categoría» (fichas con las categorías del tipo, generales y personales, y «+ Agregar categoría», que abre la hoja de siempre), «Método de pago» (fichas), «Fecha» («Hoy», «Ayer», «Otra fecha» y «Fecha seleccionada»), «Nota» (opcional, mismo máximo de caracteres de hoy), «Resumen» (Valor, Categoría, Método, Fecha; se actualiza mientras se llena) y los botones «Guardar» y «Cancelar». Las dos columnas del Figma no se prueban (son medidas): solo el orden.
- **D4 — Decidido.** Con el método «Tarjeta crédito», bajo el método aparecen: la tarjeta (fichas de las tarjetas del usuario y «+ Agregar tarjeta», que abre la hoja de siempre), las cuotas (1, 3, 6, 12 u «Otra» de 1 a 60), el mes del primer pago y la cuota estimada que calcula el backend (cargando, error con «Reintentar», o la cuota; con 1 cuota y sin interés, el aviso de hoy). El resumen agrega las filas de la tarjeta y la nota de la cuota. Se guarda como COMPRA con tarjeta (`createPurchase`), no como movimiento, con el cuerpo de hoy.
- **D5 — Decidido.** «Guardar» se habilita solo con valor mayor que cero, categoría y método; con tarjeta, además tarjeta elegida, cuotas válidas y la estimación lista. Mientras guarda queda deshabilitado con un indicador y dos toques envían UNA sola solicitud. Mismos cuerpos, misma clave de idempotencia (un reintento tras un fallo usa la misma clave mientras no cambie nada de lo enviado; si cambia, otra; con `IDEMPOTENCY_KEY_REUSED`, otra; cambiado por #147: tras un envío sin confirmar la clave se conserva aunque cambien los datos, `14-borrador-registro.md`, CA-RF06-111) y mismos mensajes de error (409 en proceso, categoría borrada, errores de la compra), en una alerta sobre los botones.
- **D6 — Decidido.** Al guardar se ve la misma pantalla de confirmación de móvil («¡Listo!», con el mensaje de ingreso, egreso o compra en cuotas) y su botón «Listo». «Cancelar» y «Listo» vuelven atrás si hay historial y, si no, a «/»; «Cancelar» no pide confirmación (cambia en #143: con datos sin guardar, pregunta).
- **D7 — Decidido.** Cambiar el método de «Tarjeta crédito» a otro oculta la sección de la tarjeta, deja de exigirla y se guarda como movimiento normal (sin tarjeta ni cuotas en lo enviado). Al volver a «Tarjeta crédito» no queda elegida la tarjeta de antes.
- **D8 — Decidido (fuera de alcance).** Préstamos y avance en efectivo (rutas aparte), editar movimientos, y cualquier cambio a lo que se envía al backend. Tampoco se prueban medidas ni colores.

Decisiones agregadas tras la revisión de la puerta A (2026-12-23, también «Aprobado por delegación»):

- **D9 — Decidido.** Una tarjeta recién creada con «+ Agregar tarjeta» aparece como una opción más y NO queda elegida (igual que en móvil). La categoría nueva sí queda elegida (CA-RNF05-138).
- **D10 — Decidido.** Al cambiar el tipo con `router.replace` (misma ruta, otros parámetros) el formulario se reinicia por completo: valor, categoría, método, tarjeta, cuotas, nota y fecha vuelven a su estado inicial.
- **D11 — Decidido.** Mientras guarda, el valor, las fichas (categoría, método, tarjeta, cuotas, mes, fecha), la nota y los botones «Guardar» y «Cancelar» quedan deshabilitados.
- **D12 — Decidido.** Con valor 0 o vacío NO se pide la estimación ni sale el error de la cuota: la zona de la cuota queda quieta (sin «Calculando» ni error) y «Guardar» deshabilitado.
- **D13 — Decidido.** En el formulario de escritorio los avisos de «categoría eliminada» y «tarjeta eliminada» no piden volver atrás: «Esa categoría ya no existe. Elige otra.» y «Esa tarjeta ya no existe. Elige otra.» (en inglés: «That category no longer exists. Pick another one.» / «That card no longer exists. Pick another one.»). Además la selección rota se borra y «Guardar» queda deshabilitado. Son textos nuevos.
- **D14 — Decidido.** Si falla la carga de categorías, «Guardar» queda deshabilitado; si el tipo no tiene categorías se ve el aviso de lista vacía que ya usa el selector de categorías («No encontramos categorías con ese nombre.») junto a «+ Agregar categoría», sin pantalla en blanco. Un 401 se trata igual que en móvil (el formulario reutiliza el selector de categorías tal cual), sin criterio propio.
- **D15 — Decidido.** Antes de llenar, el «Resumen» muestra sus filas con «—» en lo que falta (Valor, Categoría, Método). La fecha del resumen es siempre la fecha corta de móvil («Hoy», «Ayer» o la fecha).

## Formulario

### CA-RNF05-135 — Se ve un solo formulario con todo en su orden, sin pasos

- **Dado** una sesión activa, en escritorio (1280 px), con categorías del backend
- **Cuando** el usuario abre el registro de un egreso
- **Entonces** ve, en este orden, «Registrar movimiento» (una sola vez), «Valor», «Tipo de egreso» con sus fichas (antes «Categoría»; cambiado por #176, `23-debts-from-register.md`, CA-RF05-R02), «Método de pago» con sus fichas, «Fecha» con «Hoy», «Nota» (opcional), «Resumen» y los botones «Guardar» y «Cancelar» (orden según la primera aparición de cada título; los textos que el resumen repite no cuentan); el campo del valor vacío, «Fecha seleccionada» con la fecha de hoy y la nota vacía.
- **Y** no hay contador de pasos («1 de 5»), ni «Siguiente», ni «Atrás», ni ninguna ventana modal.

### CA-RNF05-136 — Las fichas de tipo y el tipo inválido

- **Dado** el formulario en escritorio
- **Cuando** el usuario lo mira o toca una ficha de tipo
- **Entonces** ve «+ Ingreso» y «− Egreso», con la del tipo actual elegida; tocar la otra navega con `replace` a `/new-transaction` con ese tipo (una sola vez, sin guardar nada); tocar la actual no navega.
- **Y** un ingreso trae sus categorías (no las de egreso) y los métodos Efectivo, Tarjeta débito y Transferencia, sin «Tarjeta crédito».
- **Y** con un tipo inválido o ausente redirige a «/» sin mostrar el formulario.

### CA-RNF05-137 — El valor

- **Dado** el formulario combinado en pantalla (se ve «Registrar movimiento»; así la prueba no pasa por el flujo móvil) y el campo «Monto en pesos»
- **Cuando** el usuario escribe
- **Entonces** se muestra con puntos de miles («$ 45.000»), solo deja dígitos, sin ceros a la izquierda y con tope de 12 dígitos.

### CA-RNF05-138 — La categoría

- **Dado** el formulario
- **Cuando** cargan las categorías, fallan o el usuario elige
- **Entonces** mientras cargan ve «Cargando categorías»; si fallan, la alerta con «Reintentar» (que las pide de nuevo); al cargar, una ficha por categoría del tipo (con «Personal» en las propias) y una sola queda elegida a la vez, sin ventana modal.
- **Y** «+ Agregar categoría» abre la hoja «Nueva categoría»; al crearla, queda elegida y lo escrito (el valor) se conserva.

### CA-RNF05-139 — El método de pago

- **Dado** un egreso
- **Cuando** mira los métodos
- **Entonces** ve Efectivo, Tarjeta débito, Tarjeta crédito y Transferencia, sin ninguno elegido, y una sola ficha queda elegida a la vez.

### CA-RNF05-140 — La fecha

- **Dado** la fecha, con «Hoy» elegida
- **Cuando** el usuario elige «Ayer» u «Otra fecha» (y un día del calendario)
- **Entonces** «Fecha seleccionada» muestra el día elegido y lo que se guarda lleva esa fecha (`date`, `AAAA-MM-DD`).

### CA-RNF05-141 — La nota

- **Dado** el campo «Nota»
- **Cuando** el usuario escribe o lo deja vacío
- **Entonces** se corta en el máximo de hoy (200 caracteres), se envía sin espacios sobrantes y, vacía, no se envía descripción.

### CA-RNF05-142 — El resumen

- **Dado** el formulario con valor, categoría y método
- **Cuando** el usuario los cambia
- **Entonces** el «Resumen» muestra, en orden, Valor, Categoría (como la muestra el selector: `categoryName(category)`), Método y Fecha («Hoy», «Ayer» o la fecha corta) y se actualiza al cambiar cada uno.

## Guardar

### CA-RNF05-143 — «Guardar» solo se habilita con lo necesario

- **Dado** el formulario
- **Cuando** falta el valor (o es 0), la categoría o el método
- **Entonces** «Guardar» está deshabilitado y tocarlo no envía nada; con los tres, queda habilitado.

### CA-RNF05-144 — Lo que se envía y la confirmación

- **Dado** un movimiento completo (no con tarjeta de crédito)
- **Cuando** el usuario toca «Guardar»
- **Entonces** se envía una sola vez `createTransaction({ type, amount, date, categoryId, paymentMethod[, description] })`, con `amount` numérico en pesos enteros y una clave UUID, y se ve «¡Listo!» con «Registramos tu egreso/ingreso de $ X en Categoría.», sin el formulario. Sin nota (o con una nota de solo espacios) el cuerpo no trae la propiedad `description`.
- **Y** «Listo» cierra: vuelve atrás si hay historial y, si no, a «/».

### CA-RNF05-145 — Guardando y doble toque

- **Dado** una solicitud en curso
- **Cuando** el usuario toca «Guardar» dos veces, incluso sin que la pantalla se repinte entre un toque y otro (depende de la bandera síncrona de guardado, no de que el botón ya esté deshabilitado)
- **Entonces** se envía una sola solicitud, «Guardar» queda deshabilitado con un indicador y el formulario sigue a la vista hasta que responde.

### CA-RNF05-146 — Si guardar falla

- **Dado** que el backend responde con error
- **Cuando** el usuario intenta guardar
- **Entonces** ve una alerta sobre los botones con el mensaje en lenguaje cotidiano (error del servidor: «No pudimos guardar tu movimiento…»; sin conexión; 409 en proceso), sin códigos ni jerga técnica, y el formulario queda como estaba, con «Guardar» habilitado.
- **Y** si la categoría ya no existe (`CATEGORY_NOT_FOUND`) ve «Esa categoría ya no existe. Elige otra.» (sin «Vuelve atrás»), la categoría elegida se borra, el resto queda como estaba y «Guardar» queda deshabilitado hasta que elija otra (D13).
- **Y** reintentar sin cambiar nada usa la misma clave y los mismos datos; si tras un rechazo claro cambia el valor, la categoría, el método, la nota o la fecha, usa otra clave, y tras un envío sin confirmar la conserva (#147, CA-RF06-111); con `IDEMPOTENCY_KEY_REUSED`, ve el aviso (CA-RF06-113) y el siguiente intento usa otra.

### CA-RNF05-147 — Cancelar

- **Dado** el formulario sin datos
- **Cuando** el usuario toca «Cancelar»
- **Entonces** vuelve atrás si hay historial y, si no, va a «/»; no pide confirmación ni guarda nada.

> Cambia en el paquete #143: con datos sin guardar, «Cancelar» pregunta antes de salir (CA-RF06-38); desde #145 el texto es «¿Seguro que quieres cancelar?» y confirmar borra el borrador (CA-RF06-80).

## Con tarjeta de crédito

### CA-RNF05-148 — Aparece la sección de la tarjeta

- **Dado** el formulario de un egreso
- **Cuando** el usuario elige «Tarjeta crédito» y una tarjeta
- **Entonces** ve, bajo el método y antes de la fecha: «¿Con cuál tarjeta fue?» con sus fichas y «+ Agregar tarjeta», «¿Cuántas cuotas?», «¿En qué mes pagas la primera cuota?» (mes actual) y «Cuota estimada», todo antes de la sección «Fecha» y del «Resumen»; los tres títulos de la sección aparecen una sola vez (no se repiten en el resumen); la tarjeta elegida aparece elegida y no hay ventana modal.
- **Y** con otro método no se ve nada de esto ni se piden las tarjetas.

### CA-RNF05-149 — Cargando, error y sin tarjetas

- **Dado** la sección de la tarjeta
- **Cuando** cargan las tarjetas, fallan o el usuario no tiene
- **Entonces** ve «Cargando tus tarjetas»; si fallan, el aviso con «Reintentar» (que las pide de nuevo); si no tiene, «Todavía no tienes tarjetas. Agrega la primera para continuar.» y «+ Agregar tarjeta»; en los tres casos «Guardar» está deshabilitado.
- **Y** «+ Agregar tarjeta» abre la hoja «Nueva tarjeta» sin perder lo escrito; la tarjeta creada ahí aparece como una opción más y no queda elegida (CA-RNF05-160).

### CA-RNF05-150 — Cuotas y mes del primer pago

- **Dado** una tarjeta elegida
- **Cuando** el usuario cambia las cuotas, el mes o el valor
- **Entonces** «1 cuota» viene elegida y la estimación se pide con `value`, `installments` y `firstPayment` (`AAAA-MM`) de lo elegido: una primera vez de inmediato y los cambios, tras una breve espera (400 ms hoy); «Mes siguiente» y «Mes anterior» mueven el mes.

### CA-RNF05-151 — «Otra» cantidad de cuotas

- **Dado** «Otra» elegida
- **Cuando** el usuario escribe el número de cuotas
- **Entonces** de 1 a 60 se pide la estimación y «Guardar» se habilita; con 0, 61 o vacío no se pide nada, «Guardar» queda deshabilitado (también al elegir «Otra» con el campo aún vacío: la estimación de «1 cuota» ya no vale) y (con 0 o 61) ve «Las cuotas van de 1 a 60.»; solo deja dígitos, dos como máximo.

### CA-RNF05-152 — La cuota estimada

- **Dado** la estimación del backend
- **Cuando** calcula, falla o responde
- **Entonces** ve «Calculando tu cuota» mientras calcula; si falla, «No pudimos calcular tu cuota. Inténtalo de nuevo.» con «Reintentar» y «Guardar» deshabilitado; al responder, «Cuota estimada» con «$ X x N» (pesos enteros, tal como los entrega el backend) y la nota «Estimado con la tasa de tu tarjeta…».
- **Y** con 1 cuota y una tarjeta sin interés en la cuota única, ve el aviso de pago único y no «Cuota estimada».

### CA-RNF05-153 — «Guardar» con tarjeta

- **Dado** el método «Tarjeta crédito»
- **Cuando** falta la tarjeta, las cuotas no son válidas (0, 61 o vacío en «Otra»), la estimación aún no llega (o se está recalculando) o el valor es 0
- **Entonces** «Guardar» está deshabilitado y tocarlo no envía nada; con tarjeta, cuotas válidas y la estimación lista, queda habilitado. Cada causa se prueba por separado: con cuotas inválidas el valor sigue siendo válido, y con valor 0 las cuotas siguen bien.

### CA-RNF05-154 — El resumen con tarjeta

- **Dado** una compra con tarjeta completa
- **Cuando** el usuario mira el «Resumen»
- **Entonces** ve, en orden, después del título «Resumen»: Valor, Categoría, Método («Tarjeta crédito»), Tarjeta, Cuotas, Cuota estimada, Primer pago, Último pago y Fecha, y la nota de la cuota.

### CA-RNF05-155 — Lo que se envía con tarjeta

- **Dado** una compra completa a 12 cuotas desde diciembre
- **Cuando** el usuario toca «Guardar»
- **Entonces** se envía `createPurchase(cardId, { description, categoryId, value, installments, firstPayment, date }, clave UUID)` y no `createTransaction`; `description` es la nota sin espacios sobrantes o, sin nota (o con una nota de solo espacios), el nombre de la categoría tal como lo entrega el backend (también en una categoría personal, por ejemplo «Mascotas»), y el resumen muestra `categoryName(category)` como el móvil; se ve «¡Listo!» con «Registramos tu compra de $ X en Categoría con Tarjeta, a N cuotas de $ Y.»
- **Y** con «Ayer», `date` es el de ayer.

### CA-RNF05-156 — Guardando la compra y si falla

- **Dado** la compra
- **Cuando** el usuario toca «Guardar» dos veces o el backend falla
- **Entonces** dos toques (sin repintar entre uno y otro) envían una sola compra y «Guardar» queda deshabilitado; con error del servidor, 409 en proceso o sin conexión, ve la alerta de la compra sobre los botones y el formulario queda como estaba.
- **Y** si la tarjeta ya no existe ve «Esa tarjeta ya no existe. Elige otra.» y si la categoría ya no existe «Esa categoría ya no existe. Elige otra.» (sin «Vuelve atrás»); la selección rota se borra, lo demás queda como estaba y «Guardar» queda deshabilitado hasta elegir otra (D13).
- **Y** reintentar sin cambiar nada usa la misma clave; si cambian las cuotas, otra (más casos en CA-RNF05-167).

### CA-RNF05-157 — Cambiar de método

- **Dado** una compra con tarjeta a medio llenar
- **Cuando** el usuario elige otro método
- **Entonces** desaparece la sección de la tarjeta (y «Cuota estimada», «Primer pago»), «Guardar» se habilita con lo que ya hay y guarda un movimiento normal (`createTransaction`, sin tarjeta ni cuotas) con su confirmación de egreso.
- **Y** al volver a «Tarjeta crédito» ninguna tarjeta queda elegida y «Guardar» está deshabilitado.

## Agregado tras la revisión (puerta A)

### CA-RNF05-160 — La tarjeta recién creada no queda elegida

- **Dado** la sección de la tarjeta, con tarjetas
- **Cuando** el usuario crea una tarjeta con «+ Agregar tarjeta» («Nu», tasa 20 %)
- **Entonces** la hoja se cierra, la tarjeta nueva aparece como una ficha más («Nu, Tasa 20 % E.A.») sin estar elegida, ninguna otra queda elegida, no se pide ninguna estimación, «Guardar» está deshabilitado y el valor escrito se conserva.

### CA-RNF05-161 — Cambiar de tipo reinicia el formulario

- **Dado** una compra con tarjeta a medio llenar (valor, categoría, tarjeta, cuotas, mes y nota)
- **Cuando** la pantalla recibe el otro tipo (`replace` a la misma ruta con `type=INCOME`)
- **Entonces** el formulario vuelve a su estado inicial: valor y nota vacíos, ninguna categoría ni método elegidos, «Hoy» elegida, sin sección de la tarjeta ni «Tarjeta crédito», «Guardar» deshabilitado, y no se envía nada.
- **Y** al llenar el ingreso y guardar se envía un ingreso con su categoría (nunca `cat-1` ni una compra).

### CA-RNF05-162 — Mientras guarda no se puede cambiar nada

- **Dado** una solicitud de guardado en curso (movimiento o compra)
- **Cuando** el usuario intenta cambiar el valor, una ficha (categoría, método, tarjeta, cuotas, mes, fecha) o la nota
- **Entonces** nada cambia, «Guardar» y «Cancelar» están deshabilitados y, al responder, la confirmación («Registramos tu egreso de $ 45.000 en Alimentación.» o la de la compra) coincide con lo que se envió.

### CA-RNF05-163 — Sin valor no se pide la estimación

- **Dado** «Tarjeta crédito» y una tarjeta elegidas, con el valor vacío o en 0
- **Cuando** pasa la espera
- **Entonces** no se llama a la estimación, no se ve «Calculando tu cuota» ni el error de la cuota y «Guardar» está deshabilitado; al escribir un valor mayor que cero se pide la estimación y «Guardar» se habilita al llegar. Si el valor pasa a 0 con la estimación lista, tampoco se vuelve a pedir.

### CA-RNF05-164 — Categorías: fallo y lista vacía

- **Dado** el formulario
- **Cuando** fallan las categorías o el tipo no tiene ninguna
- **Entonces** con fallo, «Guardar» queda deshabilitado aunque lo demás esté lleno; sin categorías ve «No encontramos categorías con ese nombre.» y «+ Agregar categoría», con el título y sin pantalla en blanco.
- **Y** un 401 se trata igual que en móvil (cierra la sesión y la app vuelve al inicio de sesión): sin criterio propio ni prueba.

### CA-RNF05-165 — El resumen antes de llenar y la fecha corta

- **Dado** el formulario sin llenar
- **Cuando** el usuario lo abre y luego escribe el valor o elige otra fecha
- **Entonces** el «Resumen» muestra Valor, Categoría y Método con «—» y Fecha con «Hoy»; al escribir el valor, Valor muestra «$ 45.000» y los demás siguen con «—»; con «Otra fecha» muestra la fecha corta de móvil (no la larga de «Fecha seleccionada»).

### CA-RNF05-166 — Una estimación vieja no vale

- **Dado** una estimación lista
- **Cuando** el usuario cambia el valor, el mes, las cuotas o la tarjeta (Visa por Amex: la petición lleva el id de Amex), o pasa de «Otra» válida a 0 o vacío
- **Entonces** «Guardar» se deshabilita de inmediato y no se ve la cuota vieja hasta que llega la nueva (que habilita «Guardar»); con «Otra» en 0 o vacío no se pide nada y «Guardar» queda deshabilitado aunque el valor siga bien.
- **Y** si llega tarde la respuesta de una estimación anterior, no habilita «Guardar» ni muestra su cuota; solo vale la de la última petición.

### CA-RNF05-167 — Reintentar una compra: cuándo cambia la clave

- **Dado** una compra con tarjeta que falló
- **Cuando** el usuario cambia la tarjeta, el valor, el mes, la nota o la categoría, o cambia a «Efectivo», y guarda de nuevo
- **Entonces**, si el fallo fue un rechazo claro (400, 401, 404 o 422 de validación), va una clave nueva; con «Efectivo» se envía `createTransaction` sin `cardId`, `installments` ni `firstPayment`. Si quedó sin confirmar, va la misma clave (#147, CA-RF06-111).
- **Y** aparte: tras `IDEMPOTENCY_KEY_REUSED`, el siguiente intento lleva una clave nueva, cambie algo o no.

### CA-RNF05-168 — Nota de solo espacios

- **Dado** una nota de solo espacios
- **Cuando** el usuario guarda
- **Entonces** en un movimiento no se envía `description`; en una compra la descripción es el nombre de la categoría (también una personal como «Mascotas», que además sale en el resumen y en la confirmación).

### CA-RNF05-169 — Pago único sin interés

- **Dado** una tarjeta cuya cuota única no lleva interés (Amex) y «1 cuota»
- **Cuando** llega la estimación
- **Entonces** ve el aviso de pago único, «Guardar» está habilitado y, al guardar, se envía `installments: 1` y la confirmación dice «en 1 cuota».

### CA-RNF05-170 — El borde de 768 px

- **Dado** el registro de un egreso
- **Cuando** la ventana mide 767 px o 768 px
- **Entonces** con 767 se ve el flujo móvil por pasos («1 de 5») y con 768 el formulario combinado («Registrar movimiento»). Al cruzar los 768 px con datos escritos se pierde lo escrito: se documenta, no se prueba.

### CA-RNF05-171 — Mientras guarda, ninguna acción cambia el formulario (movimiento)

> Agregado tras la puerta B del revisor (D16, aprobado por delegación). Refuerza CA-RNF05-162.

- **Dado** una solicitud de guardado en curso de un movimiento
- **Cuando** se activa un control por su propia acción (teclado o lector de pantalla, no solo el toque con el dedo): una categoría, un método, la fecha («Ayer», «Otra fecha»), la nota, el valor o la ficha del otro tipo
- **Entonces** nada cambia, no se abre ningún calendario y no se navega (`router.replace` no se llama); solo se envió una solicitud.

### CA-RNF05-172 — Lo mismo con una compra con tarjeta

- **Dado** una solicitud de guardado en curso de una compra con tarjeta
- **Cuando** se activa por su propia acción la tarjeta, las cuotas («6 cuotas», «Otra»), el mes del primer pago, la categoría, el método, la fecha, la nota, el valor o la ficha del otro tipo
- **Entonces** nada cambia, no se pide una estimación nueva y no se navega.

### CA-RNF05-173 — La confirmación del movimiento dice lo que se envió

- **Dado** un guardado en curso, y que se intenta cambiar el valor y la categoría (se ignora, CA-RNF05-171)
- **Cuando** el backend responde
- **Entonces** el cuerpo enviado y «Registramos tu egreso de $ 45.000 en Alimentación.» son los del valor y la categoría originales.

### CA-RNF05-174 — La confirmación de la compra dice lo que se envió

- **Dado** una compra en curso, y que se intenta cambiar la tarjeta, las cuotas, el valor y la categoría
- **Cuando** el backend responde
- **Entonces** el cuerpo enviado y la confirmación («…con Visa Bancolombia, a 12 cuotas de $ 119.802.») son los de la tarjeta, las cuotas y la cuota estimada enviadas.

### CA-RNF05-175 — «Guardar» anuncia que está ocupado (movimiento)

- **Dado** un movimiento completo
- **Cuando** toca «Guardar» y mientras la solicitud está en curso
- **Entonces** «Guardar» se anuncia como ocupado (`accessibilityState.busy`); antes no lo estaba y, si el guardado falla, deja de estarlo y vuelve a estar habilitado.

### CA-RNF05-176 — «Guardar» anuncia que está ocupado (compra con tarjeta)

- **Dado** una compra con tarjeta completa
- **Cuando** toca «Guardar» y mientras la solicitud está en curso
- **Entonces** igual que CA-RNF05-175.

> Sin criterio nuevo para D18 (`saveRecord` no envía con valor 0): solo se puede ejercer llamando la acción de un botón deshabilitado, que en la pantalla real no se puede tocar; ya lo cubren CA-RNF05-143, 153 y 163 con «Guardar» deshabilitado.

## Móvil (no cambia)

### CA-RNF05-158 — En móvil, con tarjeta, sigue el paso de la tarjeta

- **Dado** el registro en móvil (360 px)
- **Cuando** el usuario elige «Tarjeta crédito» en el paso del método
- **Entonces** sigue llevando al paso «¿Con cuál tarjeta fue?», sin la sección de cuotas en el mismo formulario.

### CA-RNF05-159 — En móvil sigue el flujo por pasos

- **Dado** el registro en móvil (360 px)
- **Cuando** el usuario abre un egreso
- **Entonces** ve «Nuevo egreso», «1 de 5» y «Siguiente», sin «Registrar movimiento», sin «Resumen» y sin las fichas de tipo.

## No cubierto por pruebas

- La disposición en dos columnas, los tamaños de toque (44 px), el contraste y el foco visible: son medidas y colores.
- Lo escrito se pierde al cruzar los 768 px (girar la tableta o cambiar el tamaño de la ventana): comportamiento conocido.
- El orden de varias frases dentro del aviso del «Resumen» y el comportamiento de «Otra» con el campo precargado: lo fijan las pruebas con el flujo móvil de hoy.
- Navegación real entre tipos (aquí solo se comprueba la llamada a `replace`).
