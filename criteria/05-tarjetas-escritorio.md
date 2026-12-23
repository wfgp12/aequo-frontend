# Criterios de aceptación — Escritorio de Tarjetas (lista + panel de agregar) · issue #112

Estado: Aprobado (2026-12-23, por delegación del desarrollador en el arquitecto). Paquete #112, modo ligero.

Cumple RNF-05 (la misma interfaz en web de escritorio, Android e iOS) y RNF-04 (lenguaje cotidiano). Diseño: Figma «Aequo — Design System», marco «Tarjetas — Escritorio (real…)» (138:385); captura en `docs/ui/figma/cards-desktop-138-385.png`.

**Numeración:** serie CA-RNF05, desde el 83 (59 a 69: escritorio de Movimientos, #108; 70 a 82: escritorio de Categorías, #110).

Hoy «Mis tarjetas» es una columna de móvil de 420 px con la lista de tarjetas, el botón punteado «+ Agregar tarjeta» al final (que abre la hoja modal «Nueva tarjeta») y el botón «Avance en efectivo» debajo cuando hay tarjetas. El contenido y el comportamiento de crear una tarjeta (`05-tarjetas-pantallas.md`, CA-RF24) y de «Avance en efectivo» (`05-compra-con-tarjeta.md`, CA-RF28-F01) **no cambian**: aquí solo se dice dónde se ven en escritorio.

## Decisiones (tomadas por el arquitecto, por delegación, el 2026-12-23)

- **D1 — Decidido.** En escritorio (ancho de 768 px o más) la cabecera va en una fila: el título «Mis tarjetas» y, a la derecha, el botón «+ Agregar tarjeta» (su nombre accesible es el de siempre, «+ Agregar tarjeta»). Debajo, las tarjetas en un panel a la izquierda (cada fila igual que hoy: nombre y tasa; tocarla abre su detalle) y, si hay un panel abierto, a la derecha.
- **D2 — Decidido.** En escritorio el botón punteado del final de la lista no se muestra: lo reemplaza el de la cabecera, así que «+ Agregar tarjeta» aparece **una sola vez**, antes de las tarjetas. «Avance en efectivo» se queda donde está (bajo las tarjetas, solo si hay tarjetas) y abre lo mismo.
- **D3 — Decidido.** «+ Agregar tarjeta» abre a la derecha el panel «Nueva tarjeta» (los mismos campos y «Guardar tarjeta», más un botón «Cerrar») en lugar de la hoja modal. Crear funciona igual que hoy (validaciones, avisos de error, una sola solicitud con su clave) y, tras crear, el panel se cierra y la lista se recarga. «Cerrar» lo oculta sin llamar al backend. El panel no es un diálogo modal.
- **D4 — Decidido.** Los estados cargando, vacío («Todavía no tienes tarjetas. Agrega la primera para empezar.») y error con «Reintentar» no cambian y también se ven en escritorio.
- **D5 — Decidido.** En móvil (360 px) nada cambia: columna, botón punteado al final de la lista y hoja modal.
- **D6 — Decidido (fuera de alcance).** El detalle embebido con deuda total, cupo, próximo pago y cuotas pendientes bajo la lista del Figma no se hace: la API no entrega esos datos. Ninguna prueba lo pide ni lo prohíbe más allá de CA-RF24-F10 (la pantalla no muestra deuda, corte ni pago).

## Escritorio

### CA-RNF05-83 — Sin panel se ve la cabecera completa y la lista, sin ventana modal ni botón punteado

- **Dado** una sesión activa, en escritorio (1280 px), con las tarjetas «Visa Bancolombia» y «Amex»
- **Cuando** el usuario abre «Mis tarjetas»
- **Entonces** ve el título «Mis tarjetas», el botón «+ Agregar tarjeta» **una sola vez y antes de las tarjetas**, una fila por tarjeta con su nombre y su tasa, y «Avance en efectivo» después de las tarjetas; no ve el panel «Nueva tarjeta» ni ninguna ventana modal.

### CA-RNF05-84 — Sin tarjetas se invita a agregar la primera y no hay «Avance en efectivo»

- **Dado** el usuario sin tarjetas, en escritorio
- **Cuando** abre «Mis tarjetas»
- **Entonces** ve «Todavía no tienes tarjetas. Agrega la primera para empezar.», el botón «+ Agregar tarjeta» y ninguna fila, y no ve «Avance en efectivo».

### CA-RNF05-85 — Tocar una tarjeta abre su detalle y «Avance en efectivo» sigue funcionando

- **Dado** la lista en escritorio
- **Cuando** el usuario toca «Visa Bancolombia»
- **Entonces** se navega al detalle de esa tarjeta (una sola vez, con su identificador y su nombre) y no se abre ningún panel ni ventana modal.
- **Y** al tocar «Avance en efectivo» se navega a esa pantalla.

### CA-RNF05-86 — «+ Agregar tarjeta» abre el panel «Nueva tarjeta», sin ventana modal

- **Dado** la lista en escritorio
- **Cuando** el usuario toca «+ Agregar tarjeta»
- **Entonces** ve a la derecha «Nueva tarjeta» con los campos «Alias» y «Tasa de interés E.A.» vacíos, el interruptor «Compras a 1 cuota sin intereses» apagado y los botones «Guardar tarjeta» y «Cerrar»; la lista sigue a la vista; no se abre ninguna ventana modal.

### CA-RNF05-87 — «Cerrar» oculta el panel sin crear nada

- **Dado** el panel «Nueva tarjeta» abierto con un alias y una tasa escritos
- **Cuando** el usuario toca «Cerrar»
- **Entonces** el panel desaparece, no se llamó al backend para crear y, al abrirlo de nuevo, los campos están vacíos.

### CA-RNF05-88 — Crear una tarjeta envía lo mismo que hoy, cierra el panel y recarga la lista

- **Dado** el panel «Nueva tarjeta» con el alias «Visa Oro» y la tasa «29,21»
- **Cuando** el usuario toca «Guardar tarjeta»
- **Entonces** se envía una sola creación con el cuerpo de siempre (nombre «Visa Oro», tasa 0,2921 y `interestFreeSingleInstallment` en falso) y una clave UUID, el panel se cierra, la lista se vuelve a pedir y muestra «Visa Oro» una sola vez, sin aviso de «guardada».

### CA-RNF05-89 — Si crear falla o los datos no sirven, el panel sigue abierto con el aviso

- **Dado** el panel «Nueva tarjeta» abierto
- **Cuando** el usuario toca «Guardar tarjeta» con el alias vacío
- **Entonces** ve un aviso, el panel sigue abierto y no se llama al backend.
- **Y** si escribe alias y tasa y no hay conexión con el servidor, ve «No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.», el panel sigue abierto con lo escrito y se puede intentar de nuevo.

### CA-RNF05-90 — Los estados de la lista se ven también en escritorio

- **Dado** «Mis tarjetas» en escritorio
- **Cuando** las tarjetas están cargando, o la consulta falla
- **Entonces** ve, respectivamente, «Cargando tus tarjetas», o el aviso «No pudimos cargar tus tarjetas. Inténtalo de nuevo en unos minutos.» con «Reintentar», que vuelve a consultar y muestra la lista; en ningún caso aparece el panel.

## Móvil: no cambia

### CA-RNF05-91 — En móvil siguen el botón punteado al final y la hoja modal

- **Dado** «Mis tarjetas» en móvil (360 px), con tarjetas
- **Cuando** el usuario la ve y toca «+ Agregar tarjeta»
- **Entonces** el botón «+ Agregar tarjeta» aparece una sola vez, después de las tarjetas y antes de «Avance en efectivo»; al tocarlo se abre la hoja modal «Nueva tarjeta».

## Fuera de alcance de estas pruebas (los revisa la puerta B)

Las medidas exactas (ancho de la lista y del panel, que el título y el botón estén en la misma fila y a la derecha), el fondo gris de la lista, los colores y el detalle embebido del Figma (D6).
