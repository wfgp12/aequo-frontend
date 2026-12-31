# Criterios de aceptación — 13. Mejoras del registro de movimientos (issue #143)

Estado: Borrador (decisiones tomadas por el arquitecto, por delegación del desarrollador, 2026-12-24)

Pantalla: registro de ingreso y egreso (`/new-transaction`), por pasos en móvil y formulario combinado en escritorio. Completa a `02-registro.md`, `02-registro-idempotencia.md`, `02-registro-escritorio.md` y `05-compra-con-tarjeta.md`. Requisito: RF-06 (registrar un movimiento).

**Con datos sin guardar** quiere decir: monto mayor que 0, o ya se escribió o eligió algo (categoría, método, fecha, nota, tarjeta), y todavía no se ha guardado.

**Nombres que usan las pruebas:** el fondo del diálogo se identifica como `dialog-backdrop`, la marca de la opción elegida como `selected-mark`, y cada fila tocable del resumen es un botón cuyo nombre empieza por su etiqueta y trae su valor («Valor $ 45.000»).

---

## 1. Salir sin guardar

> Cambia en el paquete #145: los textos del diálogo son «¿Seguro que quieres cancelar?», «Se borrará lo que habías escrito.» y «Sí, cancelar», y confirmar borra el borrador (ver `14-borrador-registro.md`).

### CA-RF06-26 — Sin nada escrito, «✕» sale directo

- **Dado** el primer paso del registro en móvil, sin nada escrito (o con el monto en 0)
- **Cuando** toco «✕»
- **Entonces** vuelvo a la pantalla anterior sin ningún diálogo.

### CA-RF06-27 — Con datos sin guardar, «✕» pregunta antes de salir

- **Dado** el registro en móvil con un monto escrito
- **Cuando** toco «✕»
- **Entonces** sigo en el registro y veo «¿Salir sin guardar?», «Vas a perder lo que escribiste.», el botón principal «Seguir registrando» y el botón «Salir».

### CA-RF06-28 — «Seguir registrando» me deja donde estaba

- **Dado** el diálogo abierto en un paso cualquiera
- **Cuando** toco «Seguir registrando»
- **Entonces** el diálogo se cierra y sigo en el mismo paso, con todo lo escrito y elegido.

### CA-RF06-29 — «Salir» descarta y vuelve

- **Dado** el diálogo abierto
- **Cuando** toco «Salir»
- **Entonces** vuelvo a la pantalla anterior y no se envía nada al backend.

### CA-RF06-30 — Tocar fuera del diálogo es seguir registrando

- **Dado** el diálogo abierto
- **Cuando** toco fuera de él
- **Entonces** se cierra y sigo en el registro con todo.

### CA-RF06-31 — Una elección hecha cuenta, aunque borre el monto

- **Dado** que avancé, elegí categoría, volví al primer paso y borré el monto
- **Cuando** toco «✕»
- **Entonces** el diálogo pregunta igual.

### CA-RF06-32 — El botón atrás de Android pregunta con datos

- **Dado** el registro en un teléfono Android, con datos sin guardar
- **Cuando** toco el botón atrás del teléfono
- **Entonces** veo el diálogo y sigo en el registro.

### CA-RF06-33 — El botón atrás de Android sale directo sin datos

- **Dado** el registro en Android sin nada escrito
- **Cuando** toco atrás
- **Entonces** vuelvo a la pantalla anterior sin diálogo.

### CA-RF06-34 — Después de guardar no pregunta

- **Dado** la confirmación «¡Listo!»
- **Cuando** toco «Listo» o el botón atrás de Android
- **Entonces** salgo sin diálogo.

### CA-RF06-35 — Doble toque

- **Dado** el registro con datos sin guardar
- **Cuando** toco «✕» dos veces seguidas, o «Salir» dos veces seguidas
- **Entonces** hay un solo diálogo, y «Salir» me devuelve una sola pantalla.

### CA-RF06-36 — Si el guardado falló, sigue preguntando

- **Dado** que guardar falló (sin conexión o error del servidor) y veo el aviso
- **Cuando** toco «✕»
- **Entonces** veo el diálogo.

### CA-RF06-37 — Escritorio sin nada escrito: «Cancelar» sale directo

- **Dado** el formulario de escritorio recién abierto
- **Cuando** toco «Cancelar»
- **Entonces** salgo sin diálogo.

### CA-RF06-38 — Escritorio con datos: «Cancelar» pregunta

- **Dado** el formulario de escritorio con un monto escrito, o una categoría, una fecha o una nota
- **Cuando** toco «Cancelar»
- **Entonces** veo el mismo diálogo; «Seguir registrando» conserva el formulario y «Salir» lo cierra sin enviar nada. La barra lateral queda fuera de esta regla.

### CA-RF06-39 — En inglés

- **Dado** el dispositivo en inglés y datos sin guardar
- **Cuando** toco «Close»
- **Entonces** veo "Leave without saving?", "You'll lose what you entered.", "Keep editing" y "Leave".

### CA-RF06-65 — Atrás de Android con el diálogo abierto

- **Dado** el diálogo «¿Salir sin guardar?» abierto en un teléfono Android
- **Cuando** toco el botón atrás del teléfono
- **Entonces** el diálogo se cierra y sigo en el registro con todo.

---

## 2. La opción elegida se ve marcada (solo móvil)

### CA-RF06-40 — Categoría

- **Dado** que elegí una categoría y vuelvo a ese paso
- **Cuando** lo veo
- **Entonces** la categoría elegida tiene una marca visible (no solo color) y está anunciada como seleccionada; las demás no. La primera vez ninguna está marcada.

### CA-RF06-41 — Método de pago

- **Dado** que elegí un método de pago y vuelvo a ese paso
- **Cuando** lo veo
- **Entonces** el método elegido tiene la marca y el estado seleccionado; los demás no.

---

## 3. Corregir desde el resumen (móvil)

En todos, al confirmar el cambio vuelvo al resumen y se conserva todo lo demás, incluida la nota.

### CA-RF06-42 — Fila «Valor»

- **Dado** el resumen
- **Cuando** toco «Valor», cambio el monto y toco «Siguiente»
- **Entonces** vuelvo al resumen con el monto nuevo, y al guardar se envía ese.

### CA-RF06-43 — Fila «Categoría»

- **Dado** el resumen
- **Cuando** toco «Categoría» (veo marcada la actual) y elijo otra
- **Entonces** vuelvo al resumen con la nueva.

### CA-RF06-44 — Fila «Método»

- **Dado** el resumen
- **Cuando** toco «Método» y elijo otro
- **Entonces** vuelvo al resumen con el nuevo.

### CA-RF06-45 — Fila «Fecha»

- **Dado** el resumen
- **Cuando** toco «Fecha» y toco «Ayer», o elijo otra fecha y toco «Siguiente»
- **Entonces** vuelvo al resumen con esa fecha.

### CA-RF06-46 — Cambiar el método a tarjeta de crédito

- **Dado** el resumen de un egreso pagado con débito
- **Cuando** toco «Método» y elijo «Tarjeta crédito»
- **Entonces** elijo la tarjeta y las cuotas, y al tocar «Siguiente» vuelvo al resumen (no a la fecha), con la fecha que tenía.

### CA-RF06-47 — Filas «Tarjeta» y «Cuotas»

- **Dado** el resumen de una compra con tarjeta
- **Cuando** toco «Tarjeta» o «Cuotas»
- **Entonces** voy a ese paso; al confirmar (con la tarjeta, pasando por las cuotas, que se conservan) vuelvo al resumen con el dato nuevo.

### CA-RF06-48 — Cambiar el valor con tarjeta recalcula la cuota

- **Dado** el resumen de una compra con tarjeta
- **Cuando** toco «Valor», cambio el monto y toco «Siguiente»
- **Entonces** vuelvo directo al resumen, con las cuotas y el primer pago que tenía y la cuota estimada que el servidor calcula para el valor nuevo.
- **Y** mientras esa cuota no llega, o si no se puede calcular, no veo la del valor anterior.

### CA-RF06-49 — Mientras guarda, las filas no llevan a ningún lado

- **Dado** que toqué «Guardar» y el backend no responde todavía
- **Cuando** toco una fila del resumen
- **Entonces** sigo en el resumen.

### CA-RF06-66 — «Atrás» en un paso abierto desde el resumen

- **Dado** un paso al que llegué tocando una fila del resumen
- **Cuando** toco «Atrás», aunque haya cambiado algo en ese paso
- **Entonces** vuelvo al resumen sin ningún cambio. El paso del monto no tiene «Atrás»: se confirma con «Siguiente».

### CA-RF06-67 — De tarjeta de crédito a otro método

- **Dado** el resumen de una compra con tarjeta
- **Cuando** toco «Método» y elijo efectivo, débito o transferencia
- **Entonces** vuelvo al resumen sin las filas de la tarjeta (tarjeta, cuotas, cuota estimada, primer y último pago), y al guardar se crea un movimiento, no una compra.

### CA-RF06-68 — Fila «Primer pago»

- **Dado** el resumen de una compra con tarjeta
- **Cuando** toco «Primer pago»
- **Entonces** voy al paso de las cuotas y, al cambiar el mes y tocar «Siguiente», vuelvo al resumen. «Cuota estimada» y «Último pago» no se tocan.

---

## 4. Fecha (móvil)

### CA-RF06-50 — «Hoy» y «Ayer» avanzan solos

- **Dado** el paso «¿Cuándo fue?»
- **Cuando** toco «Hoy» o «Ayer»
- **Entonces** paso a la nota y el resumen con esa fecha, y es la que se envía.

### CA-RF06-51 — «Otra fecha» se confirma con «Siguiente»

- **Dado** el paso de fecha
- **Cuando** toco «Otra fecha» y elijo un día en el calendario
- **Entonces** sigo en el paso hasta tocar «Siguiente».

### CA-RF06-69 — «Siguiente» solo aparece con «Otra fecha»

- **Dado** el paso de fecha con «Hoy» o «Ayer» marcado
- **Cuando** lo veo
- **Entonces** está «Atrás» y no está «Siguiente»; aparece al tocar «Otra fecha».

---

## 5. Registrar otro

### CA-RF06-52 — La confirmación ofrece «Registrar otro»

- **Dado** que acabo de guardar un ingreso o un egreso
- **Cuando** toco «Registrar otro» (secundario; «Listo» sigue siendo el principal)
- **Entonces** empieza el registro del mismo tipo, vacío: primer paso, sin monto, categoría, método ni nota, fecha de hoy.

### CA-RF06-53 — El nuevo registro lleva otra clave de idempotencia

- **Dado** que toqué «Registrar otro»
- **Cuando** guardo, aunque los datos sean iguales
- **Entonces** se envía con una clave distinta y queda como otro movimiento.

### CA-RF06-54 — También en la compra con tarjeta

- **Dado** la confirmación de una compra con tarjeta
- **Cuando** toco «Registrar otro» y registro otra
- **Entonces** el registro empieza vacío (sin tarjeta elegida, 1 cuota) y la compra va con otra clave.

### CA-RF06-55 — Doble toque en «Registrar otro»

- **Dado** la confirmación
- **Cuando** toco «Registrar otro» dos veces seguidas
- **Entonces** queda un solo registro vacío y no se envía nada.

### CA-RF06-56 — Escritorio

- **Dado** la confirmación en escritorio
- **Cuando** toco «Registrar otro»
- **Entonces** veo el formulario vacío del mismo tipo.

### CA-RF06-57 — «Listo» sigue cerrando

- **Dado** la confirmación
- **Cuando** toco «Listo»
- **Entonces** salgo del registro.

### CA-RF06-58 — En inglés

- **Dado** el dispositivo en inglés
- **Cuando** guardo
- **Entonces** veo "Add another".

### CA-RF06-70 — El avance y el préstamo no lo ofrecen

> Cambiado por #176 (`23-debts-from-register.md`): vale para el avance y para el préstamo de `/new-loan`; el préstamo o abono registrado desde «Registrar ingreso» o «Registrar egreso» sí lo ofrece (CA-RF05-R23).

- **Dado** la confirmación de un avance en efectivo o de un préstamo
- **Cuando** la veo
- **Entonces** está «Listo» y no está «Registrar otro».

---

## 8. Aviso al recargar o cerrar la pestaña (solo web)

> Sustituida por el paquete #145: ya no hay aviso y lo escrito se conserva en un borrador (CA-RF06-83 y 110).

### CA-RF06-59 — Con datos sin guardar, el navegador avisa

- **Dado** el registro en la web (móvil o escritorio) con datos sin guardar
- **Cuando** recargo o cierro la pestaña
- **Entonces** el navegador muestra su aviso (`beforeunload`).

### CA-RF06-60 — Sin datos no avisa

- **Dado** el registro sin nada escrito
- **Cuando** recargo
- **Entonces** no hay aviso.

### CA-RF06-61 — Ya guardado no avisa

- **Dado** un movimiento ya guardado, o un «Registrar otro» todavía vacío
- **Cuando** recargo
- **Entonces** no hay aviso.

### CA-RF06-62 — Fuera del registro no avisa

- **Dado** que salí del registro
- **Cuando** recargo otra pantalla
- **Entonces** no hay aviso.

### CA-RF06-63 — No se guarda ningún borrador (RNF-12)

- **Dado** el registro con datos en la web
- **Cuando** escribo y elijo
- **Entonces** no se guarda nada en el navegador.

### CA-RF06-64 — Solo en la web

- **Dado** la app en un teléfono
- **Cuando** hay datos sin guardar
- **Entonces** no se registra ningún aviso de recarga.

---

## Límites de este paquete

- La barra lateral, el cambio entre «+ Ingreso» y «− Egreso» y el botón «atrás» del navegador no preguntan antes de descartar lo escrito.
- Salir mientras se está guardando no cambia respecto a hoy.
- El paso de fecha del avance en efectivo y del préstamo no cambia.

## No aplica en este paquete

- **Carga, vacío y arranque en frío:** no hay consultas nuevas; las de categorías, tarjetas y cuota ya están en sus criterios. El error al guardar se cruza en CA-RF06-36.
