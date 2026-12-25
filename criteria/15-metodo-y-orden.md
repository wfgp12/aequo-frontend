# Criterios de aceptación — 15. Método de pago propuesto y categorías por uso (issue #150)

Estado: Aprobado (2026-12-24, por el arquitecto por delegación del desarrollador). Paquete en modo ligero.

Pantalla: «Registrar ingreso» y «Registrar egreso», por pasos en móvil y formulario combinado en escritorio. Requisito: RF-06. Contrato: `GET /categories` (`usageCount`) y `GET /transactions/last-payment-method`.

**Propuesta:** el método (y, si fue con tarjeta, la tarjeta) del último registro del mismo tipo, según el backend. No es algo escrito por la persona.

No hay textos nuevos ni botones nuevos: el doble toque al guardar sigue cubierto por los criterios actuales.

## 1. Método de pago propuesto

### CA-RF06-128 — En móvil viene marcado y no avanza solo

- **Dado** que el backend dice que mi último método de egreso (o de ingreso) fue uno concreto
- **Cuando** llego al paso del método
- **Entonces** ese método está marcado, los demás no, y sigo en el paso.

### CA-RF06-129 — Tocar el propuesto u otro avanza como hoy

- **Dado** el paso del método con la propuesta marcada
- **Cuando** toco ese método u otro
- **Entonces** paso a la fecha, con el que toqué.

### CA-RF06-130 — En móvil, con tarjeta

- **Dado** que lo último fue con tarjeta de crédito y esa tarjeta existe
- **Cuando** toco «Tarjeta crédito»
- **Entonces** veo la tarjeta marcada, sin avanzar sola. Las cuotas y el primer pago vienen como siempre (1 cuota, mes actual).

### CA-RF06-131 — En escritorio viene preseleccionado

- **Dado** el formulario de escritorio con una propuesta
- **Cuando** escribo el monto, elijo la categoría y guardo sin tocar el método
- **Entonces** el método propuesto está elegido y es el que se envía.

### CA-RF06-132 — En escritorio, con tarjeta

- **Dado** que lo último fue con tarjeta y esa tarjeta existe
- **Cuando** abro el formulario
- **Entonces** «Tarjeta crédito» y la tarjeta están elegidas, y se guarda la compra con 1 cuota y el primer pago del mes actual.

### CA-RF06-133 — La tarjeta ya no existe

- **Dado** que lo último fue con una tarjeta que ya no está
- **Cuando** llego al método (o abro el formulario)
- **Entonces** «Tarjeta crédito» está marcada, ninguna tarjeta lo está y no veo ningún error.

### CA-RF06-134 — En móvil, la tarjeta se conserva al cambiar de método

- **Dado** la tarjeta propuesta marcada, o una que ya elegí
- **Cuando** cambio a otro método y vuelvo a «Tarjeta crédito»
- **Entonces** sigue marcada la que elegí (o la propuesta, si no había elegido ninguna).

### CA-RF06-135 — Mientras llega la propuesta puedo registrar (arranque en frío)

- **Dado** que el backend todavía no responde
- **Cuando** registro
- **Entonces** no espero: nada está marcado, elijo y avanzo o guardo.

### CA-RF06-136 — Sin propuesta no hay aviso

- **Dado** que la petición falla (sin conexión o error del servidor) o responde `null`
- **Cuando** llego al método
- **Entonces** nada está marcado y no veo ningún error.

### CA-RF06-137 — Una respuesta tardía no pisa lo que elegí

- **Dado** que la propuesta llega después de que ya elegí método (o método y tarjeta)
- **Cuando** llega
- **Entonces** sigue lo que yo elegí y la propuesta se descarta entera: tampoco marca su tarjeta, ni ahora ni si después cambio a «Tarjeta crédito». Si todavía no había elegido método, aparece marcada.

### CA-RF06-138 — La propuesta no es algo que yo escribí

- **Dado** el registro con la propuesta y sin nada escrito
- **Cuando** cancelo, o salgo y vuelvo
- **Entonces** no me pide confirmación, no queda borrador y no veo «Recuperamos lo que estabas escribiendo.».

### CA-RF06-139 — El borrador manda sobre la propuesta

- **Dado** un borrador con método (y tarjeta) elegidos
- **Cuando** lo recupero y la propuesta dice otra cosa
- **Entonces** veo lo del borrador.
- **Y** el borrador manda solo en lo que tiene: si no tiene método, veo marcada la propuesta.

### CA-RF06-140 — «Registrar otro» la vuelve a pedir

- **Dado** la confirmación de un registro
- **Cuando** toco «Registrar otro»
- **Entonces** se propone lo que el backend responda ahora.

## 2. Categorías por uso

### CA-RF06-141 — Las más usadas primero (móvil)

- **Dado** categorías generales y propias con distinto `usageCount`
- **Cuando** llego al paso de la categoría
- **Entonces** las veo de mayor a menor uso, sin separar generales de propias.

### CA-RF06-142 — En empate, el orden recibido

- **Dado** categorías con el mismo uso (o ninguna usada)
- **Entonces** entre ellas se conserva el orden en que las mandó el backend.

### CA-RF06-143 — Igual en escritorio

- **Dado** el formulario de escritorio
- **Entonces** las categorías salen en el mismo orden.

### CA-RF06-144 — El buscador conserva el orden

- **Cuando** busco una categoría
- **Entonces** las que coinciden siguen de mayor a menor uso.

### CA-RF06-145 — La que creo desde el registro queda elegida

- **Cuando** creo una categoría desde el registro
- **Entonces** queda elegida como hoy.

### CA-RF06-146 — Fuera del registro no cambia el orden

- **Dado** «Mis categorías», un gasto fijo, un ingreso recurrente o la edición de un movimiento
- **Entonces** las categorías salen en el orden recibido.

## 3. Contrato

### CA-RF06-147 — Se pide el último método del tipo

- **Cuando** se abre el registro
- **Entonces** se pide `GET /transactions/last-payment-method?type=INCOME|EXPENSE` con la sesión.

## Decisiones resueltas (2026-12-24, arquitecto por delegación)

- D1: un borrador sin método muestra la propuesta; el borrador manda solo en lo que tiene (CA-RF06-139).
- D2: no cambia nada de lo que ya hay. En escritorio manda CA-RNF05-157: al cambiar de método se borra la tarjeta y la propuesta no vuelve a aplicarse sola. En móvil, como hoy: la tarjeta se conserva (CA-RF06-134).
- D3: si ya había elegido método antes de llegar la respuesta, la propuesta se descarta entera, también la tarjeta (CA-RF06-137).
