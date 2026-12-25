# Criterios de aceptación — 14. Borrador del registro de movimientos (issue #145)

Estado: Aprobado (2026-12-24), con D4 ajustada por el desarrollador: cancelar pide confirmación y borra el borrador. Los cambios de #147 (CA-RF06-89, 91, 99, 100, 102 y 104, secciones 7 a 11) están **Aprobados (2026-12-24)**.

Pantalla: «Registrar ingreso» y «Registrar egreso» (incluida la compra con tarjeta), por pasos en móvil y formulario combinado en escritorio. Requisito: RF-06. Fuera: préstamos, avance en efectivo y edición.

**Borrador:** lo escrito o elegido y todavía no guardado (monto, categoría, método, fecha, nota, tarjeta, cuotas, primer pago), qué pasos se completaron y el envío en curso (clave, datos enviados y hora del primer envío). Vive solo en el dispositivo (ver D8).

**Cancelar** es tocar «✕» o «Cancelar», o el atrás de Android cuando cierra el registro. Es lo único que borra al salir, y solo tras confirmar. **Todo lo demás conserva:** ir a otra sección, cambiar entre ingreso y egreso, atrás del navegador, recarga, cierre de la app o de la pestaña y sesión vencida.

**Envío sin confirmar:** un envío sin resultado claro: sin respuesta, sin conexión, error 5xx, 409 en proceso o la app recargada a mitad. Su clave se conserva (CA-RF06-98 y 111).

**422 `IDEMPOTENCY_KEY_REUSED`** (#147): deja el aviso de que puede estar guardado, pero suelta la clave: el siguiente envío lleva una nueva (CA-RF06-100 y 114). CA-RF06-98 y 111 no le aplican.

**Rechazo claro:** 400, 401, 404 o 422 de validación.

## Criterios que sustituye o cambia

- `13-mejoras-registro.md`: dejan de valer **CA-RF06-59 a 64** (aviso del navegador al recargar y «no se guarda ningún borrador»).
- **CA-RF06-26 a 39 y 65 siguen vigentes** con textos nuevos: donde decían «¿Salir sin guardar?», «Vas a perder lo que escribiste.» y «Salir», ahora son «¿Seguro que quieres cancelar?», «Se borrará lo que habías escrito.» y «Sí, cancelar» (en inglés: "Are you sure you want to cancel?", "What you had written will be deleted.", "Keep editing", "Yes, cancel"). Confirmar además borra el borrador.
- El límite de 13 sobre la barra lateral, el cambio de tipo y el atrás del navegador: siguen sin preguntar, y ahora conservan lo escrito.

---

## 1. Guardar y recuperar

### CA-RF06-71 — Se guarda a medida que escribo

- **Dado** el registro abierto
- **Cuando** escribo o elijo algo
- **Entonces** queda guardado en el dispositivo al momento, sin botón para hacerlo y sin enviar nada al servidor.

### CA-RF06-72 — Al volver recupero donde me faltaba (móvil)

- **Dado** un registro a medio llenar que dejé sin cancelar (recarga, cierre de la app, otra sección)
- **Cuando** abro otra vez el registro del mismo tipo
- **Entonces** veo el primer paso sin completar, o el resumen si están todos, con todo lo escrito y elegido.
- **Y** usar «Atrás» entre pasos no borra nada.

### CA-RF06-73 — En escritorio

- **Dado** un borrador, escrito en escritorio o en móvil
- **Cuando** abro el registro en escritorio
- **Entonces** los campos vienen llenos como los dejé.

### CA-RF06-74 — Un borrador por tipo

- **Dado** un egreso a medio llenar
- **Cuando** abro «Registrar ingreso» (o toco «+ Ingreso» en escritorio)
- **Entonces** no veo nada del egreso; al volver al egreso sigue como estaba.

### CA-RF06-75 — Un borrador por usuario

- **Dado** el borrador de una persona en un dispositivo
- **Cuando** entra otra persona y abre el registro
- **Entonces** lo ve vacío: nunca ve el borrador ajeno.

### CA-RF06-76 — Sin escribir nada no hay borrador

- **Dado** el registro recién abierto
- **Cuando** salgo sin escribir ni elegir nada, o después de borrar todo lo que había
- **Entonces** no queda borrador y al volver empiezo de cero, sin aviso de recuperación.

### CA-RF06-77 — Mientras se recupera, se ve que está cargando

- **Dado** que leer el borrador tarda
- **Cuando** abro el registro
- **Entonces** veo un indicador de carga, no un formulario vacío en el que pueda escribir y perder lo escrito.

### CA-RF06-78 — Si el almacenamiento falla, el registro funciona igual

- **Dado** que leer o escribir en el dispositivo falla, no hay espacio o lo guardado está dañado
- **Cuando** uso el registro
- **Entonces** funciona como sin borrador: puedo escribir y guardar, y la app no se rompe.

### CA-RF06-79 — Con los textos más largos también se conserva

- **Dado** una compra con tarjeta con la descripción y los nombres de categoría y tarjeta de longitud máxima (con tildes y emojis), y un envío sin confirmar, en Android o iOS
- **Cuando** la app se recarga
- **Entonces** recupero todo, con la misma clave. Ningún valor que se escribe en `expo-secure-store` pasa de 2048 bytes.

---

## 2. Salir ya no pregunta

### CA-RF06-80 — Cancelar pide confirmación y borra

- **Dado** el registro con datos, también recuperados o con un envío sin confirmar
- **Cuando** toco «✕», «Cancelar» o atrás de Android y confirmo con «Sí, cancelar»
- **Entonces** salgo y el borrador, la clave y el aviso se borran: al volver está vacío.
- **Y** con «Seguir registrando», tocando fuera o con atrás, todo sigue igual, también tras recargar. Sin datos, cierra directo.

### CA-RF06-81 — Doble toque en «✕»

- **Dado** el registro abierto
- **Cuando** toco «✕» dos veces seguidas
- **Entonces** hay como mucho una confirmación y se retrocede una sola pantalla.

### CA-RF06-82 — Lo que no es cancelar no pregunta y conserva

- **Dado** el registro con datos
- **Cuando** voy a otra sección desde la barra lateral o uso el atrás del navegador
- **Entonces** salgo sin preguntar y al volver está como lo dejé.
- **Y** en iOS deslizar no cierra el registro.

### CA-RF06-83 — Recargar o cerrar la pestaña no avisa

- **Dado** el registro con datos en la web
- **Cuando** recargo o cierro la pestaña
- **Entonces** el navegador no muestra ningún aviso.

---

## 3. Empezar de nuevo

### CA-RF06-84 — Solo con un borrador recuperado

- **Dado** el registro que se abrió con un borrador
- **Cuando** lo veo (cualquier paso, o el formulario de escritorio)
- **Entonces** veo que se recuperó lo que estaba escribiendo y la opción «Empezar de nuevo». Sin borrador recuperado no aparecen.

### CA-RF06-85 — Descarta tras confirmar

- **Dado** el borrador recuperado
- **Cuando** toco «Empezar de nuevo» y confirmo
- **Entonces** veo el registro vacío en el primer paso, el borrador se borra y el siguiente guardado lleva una clave nueva.

### CA-RF06-86 — Si no confirmo, no cambia nada

- **Dado** la confirmación abierta
- **Cuando** la cancelo, toco fuera o toco atrás en Android
- **Entonces** sigo donde estaba, con todo.

### CA-RF06-87 — Doble toque en «Empezar de nuevo»

- **Dado** el borrador recuperado
- **Cuando** toco dos veces seguidas «Empezar de nuevo», o su confirmación
- **Entonces** hay una sola confirmación y se descarta una sola vez, sin enviar nada.

---

## 4. Cuándo se borra

### CA-RF06-88 — Al guardar con éxito

- **Dado** un movimiento o una compra con tarjeta
- **Cuando** el servidor confirma el guardado (también si responde que ya estaba guardado)
- **Entonces** el borrador de ese tipo se borra y al volver a entrar está vacío.

### CA-RF06-89 — La respuesta llega cuando ya salí

- **Dado** que toqué «Guardar» y salí del registro antes de la respuesta
- **Cuando** el servidor responde
- **Entonces** con éxito el borrador se borra; con error se conserva.

> Cambiado por #147: mientras guarda solo se puede salir por otra sección, el atrás del navegador o cerrando la app; «✕» y el atrás de Android no hacen nada (CA-RF06-118).

### CA-RF06-90 — Una escritura pendiente no lo revive

- **Dado** una escritura del borrador que todavía no termina
- **Cuando** guardo con éxito, toco «Empezar de nuevo», confirmo «Sí, cancelar» o cierro sesión
- **Entonces** al terminar esa escritura el borrador sigue borrado.

### CA-RF06-91 — Una respuesta tardía no borra el borrador nuevo

- **Dado** que envié, salí, volví y tengo otro borrador (tras cancelar o «Empezar de nuevo», o con datos distintos de los enviados)
- **Cuando** llega el éxito del envío anterior
- **Entonces** el borrador nuevo se conserva.

> Cambiado por #147: si no cancelé ni toqué «Empezar de nuevo», además se conservan la clave y el aviso (CA-RF06-117).

### CA-RF06-92 — Si el guardado falla, se conserva

- **Dado** que guardar falló
- **Cuando** salgo sin cancelar, o la app se recarga
- **Entonces** el borrador sigue ahí.

### CA-RF06-93 — Al cerrar sesión a propósito

- **Dado** borradores de ingreso y de egreso
- **Cuando** toco «Cerrar sesión» (hoja «Más», barra lateral o Perfil)
- **Entonces** los dos se borran; al volver a entrar con la misma cuenta no están.

### CA-RF06-94 — Al eliminar la cuenta

- **Dado** borradores guardados
- **Cuando** elimino mi cuenta y el servidor lo confirma
- **Entonces** se borran. Si la eliminación falla, se conservan.

### CA-RF06-95 — Si la sesión vence, se conserva

- **Dado** un borrador
- **Cuando** la sesión vence (por tiempo o porque el servidor responde 401) y la misma persona vuelve a entrar
- **Entonces** lo encuentra como estaba.

### CA-RF06-96 — «Registrar otro» empieza vacío

- **Dado** la confirmación «¡Listo!»
- **Cuando** toco «Registrar otro»
- **Entonces** el registro está vacío, sin aviso de recuperación.

---

## 5. No duplicar (clave de idempotencia)

El servidor recuerda la clave **24 horas**; pasado el plazo, repetirla crea un duplicado. Si creó el registro pero no guardó la respuesta, contesta 409 «en proceso» durante 2 minutos y después duplica.

### CA-RF06-97 — La clave se guarda antes de enviar

- **Dado** que toco «Guardar»
- **Cuando** la app se recarga con la petición todavía en camino
- **Entonces** el borrador recuperado conserva la clave, los datos enviados y la hora del primer envío.

### CA-RF06-98 — Reintentar sin cambios usa la misma clave

- **Dado** un envío sin confirmar cuyo primer envío fue hace menos de 23 horas, con el borrador recuperado
- **Cuando** guardo sin cambiar nada
- **Entonces** se envían la misma clave y los mismos datos, en movimiento y en compra con tarjeta.

### CA-RF06-99 — Tras un rechazo claro, si algo cambió, clave nueva

> Cambiado por #147: antes valía para cualquier fallo. Con un envío sin confirmar la clave se conserva (CA-RF06-111).

- **Dado** un borrador cuyos envíos con esa clave fueron todos un rechazo claro
- **Cuando** cambio un dato y guardo
- **Entonces** la clave es otra.

### CA-RF06-100 — Clave ya usada: se renueva

- **Dado** que el servidor responde `IDEMPOTENCY_KEY_REUSED`
- **Cuando** vuelvo a guardar, ya con el aviso a la vista (CA-RF06-113), aunque haya recargado en medio
- **Entonces** la clave es nueva.

### CA-RF06-101 — Si no se puede escribir la clave, se envía igual

- **Dado** que el dispositivo no deja escribir
- **Cuando** toco «Guardar»
- **Entonces** el movimiento se envía una sola vez, con su clave.

### CA-RF06-102 — Aviso de envío sin confirmar

- **Dado** un borrador con un envío sin confirmar
- **Cuando** lo recupero
- **Entonces** veo, antes de poder guardar, que puede que ya se haya guardado y que revise Movimientos (o el detalle de la tarjeta), con el enlace para ir a revisar (CA-RF06-119 y 120).

### CA-RF06-103 — Un rechazo claro no avisa

- **Dado** un borrador cuyo único envío fue rechazado con 400, 401, 404 o 422 de validación
- **Cuando** lo recupero
- **Entonces** no veo ese aviso.

### CA-RF06-104 — Un rechazo posterior no quita el aviso

- **Dado** un envío sin confirmar
- **Cuando** un intento posterior es rechazado con 400, 401, 404 o 422 de validación
- **Entonces** el aviso sigue, hasta guardar con éxito, descartar o cancelar.
- **Y** (#147) igual si antes hubo un 422 `IDEMPOTENCY_KEY_REUSED`: cuando el envío siguiente, con clave nueva, recibe un rechazo claro y recargo, sigo viendo el aviso.

### CA-RF06-105 — Pasadas 23 horas no se reutiliza la clave

- **Dado** un envío sin confirmar cuyo **primer** envío con esa clave fue hace 23 horas o más (los reintentos no reinician la cuenta)
- **Cuando** toco «Guardar», con el borrador recién recuperado o con el formulario que seguía abierto
- **Entonces** la clave vieja no se reutiliza y el aviso es obligatorio: si no estaba a la vista, ese toque lo muestra sin enviar y el siguiente envía con clave nueva.

### CA-RF06-106 — Tras rechazarse algo eliminado, puedo cambiarlo

- **Dado** un borrador con una categoría o una tarjeta que ya no existe
- **Cuando** el guardado se rechaza, o falla la cuota estimada
- **Entonces** puedo elegir otra, sin perder lo demás, y guardar.

---

## 6. Lo que se revisa al recuperar

### CA-RF06-107 — Fecha

- **Dado** un borrador recuperado otro día
- **Cuando** lo veo
- **Entonces** si no toqué la fecha o toqué «Hoy», es la de hoy; si elegí «Ayer» u otra fecha, se conserva ese día.
- **Y** con un envío sin confirmar se conserva la fecha enviada, aunque fuera «Hoy».

### CA-RF06-108 — La cuota se vuelve a pedir

- **Dado** un borrador de compra con tarjeta
- **Cuando** lo recupero
- **Entonces** la cuota estimada es la que el servidor responde ahora. Mientras no llega, o si falla, no veo un valor viejo ni puedo guardar, y puedo reintentar.

### CA-RF06-109 — En inglés

- **Dado** el dispositivo en inglés
- **Cuando** recupero un borrador
- **Entonces** el aviso de recuperación, «Empezar de nuevo», su confirmación y el aviso de envío sin confirmar están en inglés y en palabras sencillas.

### CA-RF06-110 — Dónde se guarda

- **Dado** un borrador
- **Cuando** se guarda
- **Entonces** en la web queda en `localStorage` y en Android e iOS en el almacenamiento seguro (`expo-secure-store`).

---

## 7. Cambiar datos tras un envío sin confirmar (#147)

El backend responde 422 `IDEMPOTENCY_KEY_REUSED` si la clave ya está ocupada por otros datos u otra ruta (movimiento ↔ compra, u otra tarjeta). Eso **no garantiza** que el primer envío se haya guardado: la app nunca afirma «ya se había guardado».

### CA-RF06-111 — Cambiar un dato no cambia la clave

- **Dado** un envío sin confirmar (sin respuesta, sin conexión, 5xx, 409 en proceso o recarga a mitad) de hace menos de 23 horas
- **Cuando** cambio cualquier dato (monto, categoría, método de pago, fecha, nota, tarjeta, cuotas o primer pago) y guardo
- **Entonces** se envían los datos nuevos con **la misma clave**, también al pasar de movimiento a compra con tarjeta, al revés o a otra tarjeta.
- **Y** vale sin salir de la pantalla, al salir y volver y tras recargar, en móvil y en escritorio. Las 23 horas cuentan desde el primer envío con esa clave.

### CA-RF06-112 — Si el primero no se había guardado, se guarda normal

- **Dado** ese envío con datos cambiados
- **Cuando** el servidor lo guarda
- **Entonces** veo «¡Listo!» con los datos nuevos, sin ningún aviso nuevo, y el borrador se borra.

### CA-RF06-113 — Si la clave está ocupada, aviso de que puede estar guardado

- **Dado** un registro listo para guardar
- **Cuando** el servidor responde 422 `IDEMPOTENCY_KEY_REUSED` a cualquier envío, haya cambiado datos o no
- **Entonces** veo el aviso que ya existe, según lo que fue el **primer** envío con esa clave: «Puede que ya se haya guardado. Revisa Movimientos antes de guardar.» o, si fue una compra, «…Revisa el detalle de la tarjeta antes de guardar.».
- **Y** no veo un mensaje de error genérico (junto a «Guardar» solo puede repetirse ese mismo aviso, CA-RF06-126), no se envía nada más solo, y lo escrito se conserva, también tras recargar.

### CA-RF06-114 — Guardar otra vez, ya avisado, crea uno nuevo

- **Dado** el aviso mostrado por ese 422
- **Cuando** toco «Guardar» otra vez
- **Entonces** se envía una sola vez lo que está en pantalla, con una clave **nueva**.
- **Y** haber visto antes el aviso al recuperar no cuenta: el primer «Guardar» sale con la clave conservada.

### CA-RF06-115 — Tras un rechazo claro, sin aviso y con clave nueva

- **Dado** que mis únicos envíos fueron un rechazo claro
- **Cuando** cambio un dato, incluido el método de pago, y guardo
- **Entonces** la clave es nueva y no veo el aviso.

### CA-RF06-116 — Un rechazo claro después de uno sin confirmar no suelta la clave

- **Dado** un envío sin confirmar y un intento posterior con un rechazo claro
- **Cuando** cambio un dato y guardo
- **Entonces** va la misma clave y el aviso sigue (D4 de #147).

### CA-RF06-117 — El primer envío contesta tarde

- **Dado** que envié, salí antes de la respuesta, volví y cambié un dato (antes o después de que llegue la respuesta)
- **Cuando** el primer envío responde que se guardó
- **Entonces**, si toco «Guardar», va la misma clave (el servidor contesta 422 y veo el aviso).
- **Y** si en lugar de guardar salgo o recargo, al volver veo «Puede que ya se haya guardado…» antes de poder enviar. Nunca se crea otro sin avisar.

### CA-RF06-125 — La respuesta de un envío anterior no quita la duda

- **Dado** dos envíos con la misma clave (el segundo con datos cambiados)
- **Cuando** llega después la respuesta del primero: éxito, rechazo claro o fallo
- **Entonces** no quita la duda, el aviso ni el «ya avisado» del segundo, tampoco tras recargar: tras un 422, el siguiente «Guardar» sigue llevando clave nueva.

### CA-RF06-126 — 422 con el aviso ya a la vista

- **Dado** un borrador recuperado, con el aviso a la vista
- **Cuando** toco «Guardar» y el servidor responde 422 `IDEMPOTENCY_KEY_REUSED`
- **Entonces** veo un cambio: el mismo texto del aviso aparece también junto a «Guardar».

Decidido (D1): sin texto nuevo.

---

## 8. Mientras se guarda (#147)

### CA-RF06-118 — «✕» y el atrás de Android no hacen nada

- **Dado** un envío en camino, también si tarda por el arranque del servidor
- **Cuando** toco «✕» o el atrás de Android, una o varias veces
- **Entonces** no salgo ni veo la confirmación, y «✕» se ve deshabilitado. «Cancelar» de escritorio sigue deshabilitado.
- **Y** cuando llega la respuesta vuelven a funcionar: con error, «✕» pregunta como siempre.

---

## 9. Ir a revisar desde el aviso (#147)

### CA-RF06-119 — Enlace a Movimientos

- **Dado** el aviso de un movimiento que puede estar guardado
- **Cuando** toco su enlace
- **Entonces** voy a Movimientos sin confirmación y sin enviar nada; el borrador, la clave y el aviso se conservan.
- **Y** la lista se pide de nuevo al servidor y el registro queda cerrado.

> Límite aceptado: un movimiento con fecha futura puede no verse en la lista.

### CA-RF06-120 — Enlace al detalle de la tarjeta

- **Dado** el aviso cuando el primer envío fue una compra con tarjeta, aunque ahora haya cambiado de tarjeta o de método
- **Cuando** toco su enlace
- **Entonces** voy al detalle de la tarjeta de ese primer envío, que se pide de nuevo; el registro queda cerrado y se conserva lo mismo que en CA-RF06-119.

> Límite aceptado: una compra con primer pago en otro mes puede no verse en lo que muestra el detalle.

### CA-RF06-121 — Cómo es el enlace

- **Dado** cualquiera de los dos avisos
- **Cuando** lo veo o lo toco
- **Entonces** se anuncia como enlace, mide al menos 44×44, está en el idioma del dispositivo («Ver Movimientos» o «Ver la tarjeta»; en inglés "View Transactions" o "View card"), dos toques seguidos navegan una sola vez y mientras se guarda está deshabilitado.

---

## 10. «✕» del registro (#147)

### CA-RF06-122 — Área de toque

- **Dado** el registro por pasos (y el avance en efectivo y el préstamo, que comparten encabezado)
- **Cuando** toco «✕»
- **Entonces** el propio botón mide al menos 44×44 (un área de toque añadida por fuera no cuenta: en la web no existe).

---

## 11. El monto no tiene centavos (#147)

### CA-RF06-123 — La coma no multiplica el monto

- **Dado** un campo de monto vacío
- **Cuando** escribo «12,50» tecla a tecla, o lo pego
- **Entonces** el monto queda en $ 12 y así se envía; nunca $ 1.250.

### CA-RF06-124 — El punto sigue siendo de miles y la coma se puede borrar

- **Dado** un campo de monto
- **Cuando** escribo o pego «1.250», o «1.250,50»
- **Entonces** queda en $ 1.250.
- **Y** tras escribir una coma, si la borro puedo seguir agregando dígitos.
- **Y** tras «12,», si selecciono todo y escribo «300», queda en $ 300.

> Límite aceptado: «12.50» con punto sigue siendo $ 1.250.

> Choque anotado: `05-pago-de-tarjeta.md` (CA-RF32-F04) y `06-abonos.md` (CA-RF37-F07) dicen que no se pueden escribir signos ni decimales; con D3 la coma se ve, aunque no cambia el monto.

### CA-RF06-127 — La coma no habilita ni se arrastra

- **Dado** el registro
- **Cuando** escribo «0,50»
- **Entonces** «Siguiente» (y «Guardar» en escritorio) sigue deshabilitado.
- **Y** tras «Empezar de nuevo» el campo está vacío y acepta dígitos: la coma anterior no queda.

---

## Decisiones de #147 (resueltas el 2026-12-24)
- **D1 — 422 con el aviso ya a la vista** (borrador recuperado): el primer «Guardar» no cambiaría nada visible y parecería que no respondió. Decidido: repetir el mismo texto junto a «Guardar», sin texto nuevo.
- **D2 — Texto del enlace.** Decidido: «Ver Movimientos» y «Ver la tarjeta» (en: "View Transactions", "View card").
- **D3 — Qué se ve al teclear la coma.** Decidido: se vea «$ 12,», que los dígitos siguientes no entren y que al salir del campo quede «$ 12». Si la coma desapareciera al instante, el «5» siguiente daría $ 125. El teclado numérico del teléfono normalmente no trae coma: pasa con teclado físico, al pegar o con algunos teclados de Android. Decidido: aplicarlo en el componente compartido, o sea en **todos** los campos de monto (registro, edición, tarjetas, cuota de manejo, pagos, abonos, presupuesto, aportes, ingresos recurrentes, ahorro e interés en pesos); tasas y porcentajes no cambian. Límite: un «1,250» pegado al estilo inglés queda en $ 1.
- **D4 — Rechazo claro después de uno sin confirmar.** Decidido: conservar la clave (CA-RF06-116): el rechazo no aclara qué pasó con el anterior.
- **D5 — «✕» bloqueado sin límite de tiempo.** Las peticiones no tienen tiempo máximo propio, así que con el servidor arrancando «✕» puede quedar deshabilitado un buen rato. Decidido: aceptarlo (quedan la barra lateral, el atrás del navegador y cerrar la app).
- **D6 — Otros formularios.** Préstamo, avance en efectivo y las demás hojas siguen con clave nueva al cambiar datos (mismo riesgo de duplicado), y préstamo y avance dejan salir con «✕» mientras guardan. Decidido: un issue aparte.
- **D7 — Dos respuestas perdidas con cambio de destino** (no se guardó el primero, sí el segundo, en otro lugar): el aviso y el enlace siguen al primero. Decidido: aceptarlo como límite.

---

## Decisiones tomadas (2026-12-24)

- **D1 — Envío sin confirmar.** Avisar «Puede que ya se haya guardado. Revisa Movimientos antes de guardar.» (en compra con tarjeta, «Revisa el detalle de la tarjeta»); el aviso no lo quita un cambio de datos ni un rechazo posterior, solo guardar o descartar. 400, 401, 404 y 422 de validación son rechazos claros: solos no avisan. A las 23 h del primer envío no se reutiliza la clave, y si el aviso no estaba a la vista, el primer «Guardar» solo lo muestra.
- **D2 — Fecha con un envío sin confirmar.** Conservar la enviada, para que reintentar sin cambios sea el mismo envío y no duplique.
- **D3 — Textos y lugar.** Bajo el encabezado, «Recuperamos lo que estabas escribiendo.» y «Empezar de nuevo»; confirmación «¿Empezar de nuevo?», «Se borrará lo que habías escrito.», botones «Seguir registrando» y «Empezar de nuevo».
- **D4 — Cancelar.** «✕», «Cancelar» y atrás de Android piden confirmación y borran. Otra sección, cambio de tipo y atrás del navegador no preguntan y conservan. En iOS no se cierra deslizando. Al recargar no avisa el navegador.
- **D5 — Tocar «Hoy».** No cuenta como elegir fecha; «Hoy» sigue siendo hoy.
- **D6 — Dónde se recupera.** En el primer paso sin completar, o en el resumen. Un paso está completo cuando se confirmó; la fecha, al tocar «Hoy», «Ayer» o «Siguiente».
- **D7 — Caducidad del borrador.** No caduca; la regla de las 23 h cubre el riesgo de dinero.
- **D8 — RNF-12** («sin datos locales que no estén en el servidor»). Anotar la excepción: el borrador no es un movimiento ni cuenta en ninguna cifra.
- **D9 — Fallo del almacenamiento.** Sin mensaje.
- **D10 — Dos pestañas con el mismo registro.** Aceptarlo como límite (vale la última escritura); una pestaña sin recargar puede volver a enviar lo ya guardado en otra.

## No aplica en este paquete

- **Lista vacía:** no hay listas nuevas; las de categorías y tarjetas tienen sus criterios.
