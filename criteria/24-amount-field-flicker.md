# Criterios de aceptación — 24. El campo de valor no parpadea al teclear (issue #180)

Estado: Aprobado por el desarrollador (2026-12-31), con las decisiones D1 a D8; D3 con el cambio anotado abajo

Pantallas: **todos** los campos de valor, que comparten el mismo campo (la lista está en `20-amount-cents.md`), en web, iPhone y Android (D2).

Problema: en el iPhone, al teclear, la cifra parece borrarse y volver a aparecer. Causa probable, sin verificar en dispositivo: el campo nativo pinta lo tecleado y después la app lo reescribe ya formateado y mueve el cursor.

No cambia: el formato (`$ 1.000,00`), las cifras que entran por la derecha, el tope, los valores que se envían ni lo que dicen resúmenes y listas (CA-RF06-175 a 196 y CA-RNF05-194).

Cambia cómo se construye lo que se ve (D1): el campo donde se escribe guarda solo las cifras y no se ven; el valor con formato lo dibuja la app como texto.

Qué se comprueba en las pruebas: el campo guarda solo las cifras en centavos; ese mismo campo anuncia el monto con formato (`accessibilityValue.text`); el monto se dibuja además como texto, oculto para el lector de pantalla; vacío, la ayuda es el `placeholder` del campo y no hay texto dibujado; el campo no muestra cursor.

Fuera: los campos de porcentaje, tasa, cuotas y días. Carga, fallo del servidor (incluido el arranque lento), lista vacía y doble toque no cambian: los cubren los criterios de cada pantalla; mientras se guarda, el campo queda como en CA-RF06-212.

---

## 1. Teclear y borrar

### CA-RF06-203 — Se ve el valor; el campo guarda solo las cifras

- **Dado** un campo de valor vacío
- **Cuando** escribo tecla a tecla
- **Entonces** veo solo el valor con formato; las cifras sueltas y el cursor no se ven:

| Tecleo | El campo guarda | Se ve |
|---|---|---|
| 5 | `5` | `$ 0,05` |
| 50 | `50` | `$ 0,50` |
| 150075 | `150075` | `$ 1.500,75` |

### CA-RF06-204 — El valor cambia de una vez, sin parpadear

- **Dado** un campo de valor en el iPhone, Android o web
- **Cuando** tecleo o borro
- **Entonces** el valor pasa directo del anterior al nuevo (`$ 0,15` a `$ 1,50`): nunca se ve la cifra suelta, el campo en blanco, el valor anterior otra vez ni un cursor saltando.

> Revisión manual en dispositivo: Jest no pinta la pantalla. La prueba automática es CA-RF06-203.

### CA-RF06-205 — Teclear rápido no pierde ni duplica cifras

- **Dado** un campo de valor
- **Cuando** escribo `1500.75` o `1500,75`, con el punto o la coma en medio, tan rápido como pueda
- **Entonces** se ve `$ 1.500,75` y es `1500.75` lo que se envía: no se pierde ni se duplica ninguna cifra.

> Revisión manual en dispositivo.

### CA-RF06-206 — Borrar quita la última cifra

- **Dado** el campo en `$ 1.500,75`
- **Cuando** borro una vez
- **Entonces** se ve `$ 150,07` y el campo guarda `15007`; sigo hasta `$ 0,00`, que es el campo vacío.

### CA-RF06-207 — Lo que no cuenta no se queda en el campo

- **Dado** un campo de valor
- **Cuando** tecleo algo que no cuenta: una letra, un punto, una coma, un cero a la izquierda o la cifra que haría pasar de `$ 999.999.999.999,00`
- **Entonces** lo que se ve no cambia y el campo tampoco lo guarda: al borrar una vez después, se quita la última cifra que se ve (D5). La única excepción al cero a la izquierda es el cero guardado (CA-RF06-208).

---

## 2. Vacío, cero y valores que llegan escritos

### CA-RF06-208 — Vacío muestra la ayuda; un cero guardado es un valor

- **Dado** un campo de valor vacío
- **Cuando** se muestra
- **Entonces** veo la ayuda `$ 0,00` en gris (la del propio campo), distinta de un valor escrito; en el cupo, que es opcional, no veo nada.
- **Y** con un cero guardado veo `$ 0,00` con el color de un valor y el campo guarda `0` (excepción a CA-RF06-207): borrar una vez lo deja vacío, aunque antes haya tecleado ceros.
- **Y** si sobre ese cero tecleo `5`, veo `$ 0,05`, el campo guarda `5` y borrar una vez lo deja vacío.

### CA-RF06-209 — Un valor que llega ya escrito se sigue editando igual

- **Dado** un valor que no tecleé: al editar, como sugerido (pago de tarjeta, gasto fijo) o de un borrador recuperado
- **Cuando** aparece el campo, y luego tecleo o borro
- **Entonces** veo el valor con formato (`$ 1.254.700,50`), la cifra nueva entra por la derecha y borrar quita la última.
- **Y** si la app cambia el valor con el campo abierto («Empezar de nuevo», un sugerido que llega tarde), veo el nuevo y se sigue escribiendo a partir de él, sin restos del anterior.
- **Y** un valor con centavos se ve exacto y sigue exacto al teclear o borrar sobre él:

| Llega | Se ve | El campo guarda | Si tecleo `1` | Si en vez de eso borro |
|---|---|---|---|---|
| `0.29` | `$ 0,29` | `29` | `$ 2,91` | `$ 0,02` |
| `0.57` | `$ 0,57` | `57` | `$ 5,71` | `$ 0,05` |
| `1005.7` | `$ 1.005,70` | `100570` | `$ 10.057,01` | `$ 100,57` |

- **Y** si llega con fracciones de centavo (`0.015`), el campo guarda las mismas cifras que se ven.

> Agregado por hallazgo de la puerta B.

---

## 3. Tocar, foco y pegar

### CA-RF06-210 — Tocar el valor abre el teclado

- **Dado** un formulario con un campo de valor
- **Cuando** toco o hago clic en cualquier punto del campo, incluso en medio de la cifra
- **Entonces** se abre el teclado numérico y lo que escriba entra por la derecha, sin importar dónde toqué.
- **Y** el valor queda a la vista con el teclado abierto.
- **Y** donde el campo se enfoca solo hoy (paso 1), sigue haciéndolo.

### CA-RF06-211 — Se nota dónde estoy escribiendo

- **Dado** un campo de valor con caja, en cualquier plataforma
- **Cuando** queda enfocado, al tocarlo o al llegar con Tab en la web
- **Entonces** se resalta su borde, fijo, sin cursor ni animación (D3); al salir, se quita.
- **Y** en la web, el número grande del paso 1 enfocado se marca con una línea debajo, que se quita al salir.
- **Y** en el teléfono, el número grande del paso 1 no lleva línea ni marca: el teclado abierto basta.
- **Y** con Tab hay una sola parada por campo.

### CA-RF06-217 — El teclado se puede cerrar y volver a abrir

- **Dado** un campo de valor con el teclado abierto
- **Cuando** lo cierro (Atrás en Android, deslizar o tocar fuera) y vuelvo a tocar el campo
- **Entonces** el teclado se abre otra vez y lo que escriba entra por la derecha.

### CA-RF06-218 — La cifra siempre entra por la derecha

- **Dado** un campo con `$ 1.500,75`
- **Cuando** entro por toque, clic, doble clic o Tab, o uso las flechas, Inicio, Fin o Supr
- **Entonces** el valor no cambia; la cifra que tecleo entra por la derecha y borrar quita la última.
- **Y** solo si selecciono todo a propósito (Ctrl+A o Cmd+A), lo que tecleo reemplaza el valor.
- **Y** aunque el navegador seleccione todo por su cuenta (al llegar con Tab o con doble clic), el valor no se reemplaza.

> Agregado por hallazgo de la puerta B: en la web, `$ 45.000,00` más «5» quedaba en `$ 0,05`.

### CA-RF06-214 — Pegar sigue la regla de las cifras

- **Dado** un campo de valor vacío y enfocado en la web
- **Cuando** pego `$ 1.500,75` con Ctrl+V (o Cmd+V)
- **Entonces** se ve `$ 1.500,75`; vale la tabla de CA-RF06-180.
- **Y** si el campo ya tiene un valor, lo pegado lo reemplaza: con `$ 45.000,00`, pegar `1500.75` deja `$ 1.500,75` (D8).
- **Y** pegar algo sin cifras, o que pase del tope, no cambia nada.
- **Y** en la web, con el campo deshabilitado o mientras se guarda, Ctrl+V no cambia lo que se ve ni el valor.
- **Y** en el móvil no aparece el menú de «Pegar» al mantener presionado (D4).

---

## 4. Estados, accesibilidad y aspecto

### CA-RF06-212 — Deshabilitado

- **Dado** un campo de valor que no se puede editar (por ejemplo, mientras se guarda)
- **Cuando** lo toco
- **Entonces** no se abre el teclado ni cambia; se ve atenuado, con su valor.
- **Y** ni deshabilitado ni mientras se guarda se ven las cifras sueltas.

### CA-RF06-213 — El lector de pantalla anuncia el monto

- **Dado** un campo con `$ 1.500,75` y el lector de pantalla activo
- **Cuando** llego a él
- **Entonces** anuncia una sola vez su nombre de hoy («Monto en pesos») y `$ 1.500,75`, no las cifras `150075`; con doble toque se abre el teclado.
- **Y** vacío no anuncia un valor escrito.

> Revisión manual: VoiceOver, TalkBack y el lector en web. Comprobar en el iPhone, porque VoiceOver puede ignorar un campo con opacidad 0; lo que se exige es el resultado (anuncia el monto), no una técnica.

> Limitación aceptada por el desarrollador (2026-12-31): en la web, el lector de pantalla puede decir las cifras del campo (`150075`) además del monto formateado.

### CA-RF06-215 — Las cifras largas se ven enteras

- **Dado** una pantalla de 320 px
- **Cuando** un campo tiene `$ 999.999.999.999,00`
- **Entonces** se ve entero, en una línea, sin «…» ni cortes.
- **Y** en el paso 1 la letra se reduce como hoy (CA-RNF05-194).

> Revisión manual en dispositivo.

### CA-RF06-216 — Claro y oscuro

- **Dado** el sistema en modo claro u oscuro
- **Cuando** veo un campo de valor
- **Entonces** el valor, la ayuda, el resaltado (donde lo hay) y el estado deshabilitado se ven con contraste AA, con los colores del tema.

> Sin prueba automática: se revisa a mano.

---

## Criterios vigentes que este cambio toca

| Criterio | Qué cambia |
|---|---|
| CA-RF49-23 (`12-ajustes-iphone.md`) | No cambia: la ayuda sigue siendo la del campo, en gris (ver D6). |
| CA-RF06-179 | En el móvil se pierde «seleccionar todo y escribir»; queda en la web con Ctrl+A (D4). |
| CA-RF06-180 | En el móvil ya no se puede pegar desde el menú (D4); sobre un campo con valor, pegar reemplaza (D8). |
| CA-RF06-175 a 196 | Se espera lo mismo; cambia la forma en que las pruebas leen el campo (D7). |

---

## Decisiones (resueltas, 2026-12-31)

- **D1 — Cómo se arregla:** el campo donde se escribe guarda solo las cifras y no se ven; la app dibuja el valor; al teclear una cifra no se reescribe ni se mueve el cursor. El parpadeo solo se puede confirmar en el iPhone.
- **D2 — Dónde aplica:** en todas las plataformas (RNF-05).
- **D3 — Cómo se sabe que se está escribiendo (con cambio del desarrollador):** en el teléfono no hay línea ni marca bajo el valor del primer paso. En la web el campo enfocado sí se marca (línea en el paso 1, borde en los campos con caja). En los campos con caja el borde resaltado al enfocar vale en todas las plataformas.
- **D4 — Pegar y seleccionar:** el campo no recibe toques que muevan el cursor: en el móvil se pierde el menú de pegar y copiar, y «seleccionar todo y escribir» (CA-RF06-179); en la web quedan Ctrl+V y Ctrl+A.
- **D5 — Teclas que no cuentan:** la app las quita del campo.
- **D6 — Ayuda en el iPhone:** la ayuda es el `placeholder` del campo y vacío no se dibuja ningún texto, así que la prueba de CA-RF49-23 del monto queda como estaba.
- **D7 — Pruebas existentes:** se adaptan para leer el valor del campo con la ayuda de `__tests__/helpers/amount.ts`, sin cambiar lo que esperan.
- **D8 — Pegar sobre un campo con valor:** lo pegado reemplaza el valor. Teclear rápido nunca se toma por pegar.

---

## Se revisa a mano

- CA-RF06-204 y 215: en un dispositivo (Jest no pinta la pantalla).
- CA-RF06-210: tocar en medio de la cifra abre el teclado y el valor queda a la vista.
- CA-RF06-211: color y grosor del borde y de la línea.
- CA-RF06-213: VoiceOver, TalkBack y, sobre todo, el lector en la web, que lee el contenido de un campo de texto (las cifras) aunque se le dé otro valor.
- CA-RF06-214 y 218: en el móvil no aparece el menú de «Pegar» y no se puede mover el cursor.
- CA-RF06-216: contraste en claro y oscuro.

---

## Notas para las pruebas

- CA-RNF05-194 debe medir la letra del valor visible, no la del campo donde se escribe.
- La ayuda compartida de `__tests__/helpers/amount.ts` debe leer el valor de ese campo concreto, no cualquier texto igual de la pantalla.
