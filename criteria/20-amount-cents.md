# Criterios de aceptación — 20. El campo de valor con centavos (issue #165)

Estado: Aprobado por el desarrollador (2026-12-30), con las decisiones D1 a D7 como se recomendaron

Pantallas: **todos** los campos de valor (comparten el mismo campo): registro de ingreso y egreso (por pasos y escritorio), edición de un movimiento, compra con tarjeta, edición de compras y avances (#163), avance en efectivo, préstamo e interés en pesos, abono, pago de tarjeta, cargo fijo, cupo de la tarjeta, límite de presupuesto, gasto fijo y su pago, ingreso recurrente, base de cotización, ahorro del mes y meta de ahorro por monto.

Problema: escribir `1500.75` guardaba 150075.

Decidido por el desarrollador: el campo empieza en `$ 0,00`, cada cifra entra por la derecha, los puntos de miles se ponen solos y el punto y la coma tecleados no cuentan. Las listas, totales y reportes siguen redondeando al peso. El backend no cambia: máximo 2 decimales y tope 999.999.999.999.

Fuera: el formato de los campos de porcentaje, tasa, cuotas y días (de ellos solo se comprueba el teclado, CA-RF06-197). Carga, fallo del servidor (incluido el arranque lento), lista vacía y doble toque no cambian: los cubren los criterios de cada pantalla.

---

## 1. Escribir

### CA-RF06-175 — El campo empieza en `$ 0,00`

- **Dado** un campo de valor sin nada escrito
- **Cuando** se muestra
- **Entonces** se ve `$ 0,00`, y sigue contando como vacío: «Siguiente» o «Guardar» se comportan como hoy sin valor (deshabilitados o con «Escribe un valor mayor que cero.»).

### CA-RF06-176 — Cada cifra entra por la derecha

- **Dado** un campo de valor vacío
- **Cuando** escribo tecla a tecla
- **Entonces** el valor cambia en pantalla con cada tecla, con los puntos de miles puestos solos:

| Tecleo | Se ve |
|---|---|
| 5 | `$ 0,05` |
| 50 | `$ 0,50` |
| 150075 | `$ 1.500,75` |
| 4500000 | `$ 45.000,00` |

### CA-RF06-177 — Solo cuentan las cifras

- **Dado** un campo de valor
- **Cuando** tecleo `1500.75`, `1500,75`, letras, espacios o signos
- **Entonces** se ve `$ 1.500,75`: el punto, la coma y lo demás no hacen nada; no se puede escribir un valor negativo.

### CA-RF06-178 — Los ceros a la izquierda no cuentan

- **Dado** un campo vacío
- **Cuando** escribo `0` o `000`
- **Entonces** sigue vacío en `$ 0,00`; y si sigo con `7` se ve `$ 0,07`.

### CA-RF06-179 — Borrar va de derecha a izquierda hasta vaciar

- **Dado** el campo en `$ 1.500,75`
- **Cuando** borro una cifra cada vez
- **Entonces** veo `$ 150,07`, `$ 15,00`, `$ 1,50`, `$ 0,15`, `$ 0,01` y `$ 0,00`, que es el campo vacío (CA-RF06-175).
- **Y** si selecciono todo y escribo `300`, queda en `$ 3,00`.

### CA-RF06-180 — Pegar sigue la misma regla (D1)

- **Dado** un campo de valor vacío
- **Cuando** pego un texto
- **Entonces** cuentan solo sus cifras, igual que si las tecleara:

| Pegado | Se ve |
|---|---|
| `1500.75` | `$ 1.500,75` |
| `$ 1.500,75` | `$ 1.500,75` |
| `45000` | `$ 450,00` |

### CA-RF06-181 — Tope de 999.999.999.999

- **Dado** un campo de valor
- **Cuando** escribo `99999999999900`
- **Entonces** se ve `$ 999.999.999.999,00`.
- **Y** una cifra que haría pasar de ese tope no entra: el campo queda como estaba.

### CA-RF06-182 — Se envía exactamente lo que se ve

- **Dado** cualquiera de los campos de valor de la lista de arriba
- **Cuando** escribo `150075` y guardo
- **Entonces** el backend recibe el número `1500.75`; con `29` recibe `0.29` y con `4500000` recibe `45000`. Nunca un valor multiplicado por 100 ni con más de 2 decimales.

### CA-RF06-183 — Con cualquier valor mayor que cero se puede seguir (D4)

- **Dado** un formulario con lo demás completo
- **Cuando** escribo `1` (`$ 0,01`)
- **Entonces** «Siguiente» y «Guardar» se habilitan; en `$ 0,00` no.

---

## 2. Vacío y cero

### CA-RF06-184 — El cupo, que es opcional, vacío se ve en blanco (D2)

- **Dado** la hoja de una tarjeta sin cupo
- **Cuando** la abro
- **Entonces** «Cupo (opcional)» se ve en blanco, no `$ 0,00`; la primera cifra muestra `$ 0,0X`.
- **Y** si borro un cupo guardado hasta el final, vuelve a quedar en blanco y se envía `null`.

### CA-RF06-185 — Un cero guardado se ve y se puede quitar (D3)

- **Dado** un valor guardado en 0 (cupo o base de cotización)
- **Cuando** abro el formulario
- **Entonces** se ve `$ 0,00`.
- **Y** si lo guardo sin tocarlo, el cupo no se envía; la base de cotización, sin ningún otro cambio no envía nada y con otro cambio viaja igual que estaba guardada (CA-RF06-187).
- **Y** teclear ceros no lo cambia; teclear `5` muestra `$ 0,05`.
- **Y** borrar una vez lo deja vacío (el cupo queda en blanco y se envía `null`).

---

## 3. Cargar para editar o confirmar

### CA-RF06-186 — Un valor guardado se ve con sus centavos

- **Dado** un valor guardado de `1254700.5` o de `45000`
- **Cuando** abro su formulario (movimiento, tarjeta, cargo fijo, límite, gasto fijo, ingreso recurrente, base de cotización, ahorro del mes o meta)
- **Entonces** se ve `$ 1.254.700,50` o `$ 45.000,00`.

### CA-RF06-187 — Lo que no toco no cambia

- **Dado** un formulario de edición con un valor de `1254700.5`
- **Cuando** guardo sin tocar el valor (con o sin otros cambios)
- **Entonces** no se envía el valor, o se envía exactamente `1254700.5` donde hoy siempre viaja (meta de ahorro, pago de un gasto fijo, base de cotización cuando hay otro cambio: `0` o `1254700.5`, como estaba guardada); si no cambié nada, pasa lo mismo que hoy sin cambios.

### CA-RF06-188 — Cambiar solo los centavos sí es un cambio

- **Dado** un formulario de edición con `$ 1.500,75`
- **Cuando** borro la última cifra, escribo `6` y guardo
- **Entonces** se envía `1500.76`.

### CA-RF06-196 — Editar una compra o un avance con tarjeta (#163)

- **Dado** una compra o un avance guardado con un valor de `1500.75`
- **Cuando** abro su edición
- **Entonces** «Valor» trae `$ 1.500,75`.
- **Y** si guardo sin tocarlo (con o sin otros cambios) no se envía el valor.
- **Y** si cambio solo los centavos a `$ 1.500,76` y guardo, se envía `1500.76`.

### CA-RF06-189 — Valores sugeridos (D6)

- **Dado** el pago de tarjeta del mes con un estimado de `346270.05016469`
- **Cuando** abro «Registrar un pago»
- **Entonces** trae `$ 346.270,00` y, sin tocarlo, se envía `346270`.
- **Y** el pago de un gasto fijo estimado en `120000.55` trae `$ 120.000,55`.
- **Y** el abono sigue empezando vacío.

---

## 4. Borradores sin enviar

### CA-RF06-190 — Un borrador de antes del cambio no se divide entre 100

- **Dado** un borrador de ingreso o de egreso guardado antes del cambio con un valor de 45000 pesos
- **Cuando** abro el registro (por pasos o en escritorio)
- **Entonces** veo `$ 45.000,00` y al guardar se envía `45000`.
- **Y** si ese borrador tenía un envío sin confirmar, reintentar sin cambios usa la misma clave: no duplica.

### CA-RF06-191 — Un borrador con centavos se recupera igual

- **Dado** un egreso a medio llenar con `$ 1.500,75`
- **Cuando** salgo sin cancelar y vuelvo
- **Entonces** veo `$ 1.500,75`; y tras «Empezar de nuevo», `$ 0,00`.

---

## 5. Resúmenes y listas

### CA-RF06-192 — Los resúmenes y avisos dicen el valor exacto (D5)

- **Dado** un valor de `$ 1.500,75`
- **Cuando** veo uno de estos resúmenes antes de guardar o avisos después de guardar
- **Entonces** lo que escribí se ve `$ 1.500,75` (sin centavos, como hoy: `$ 45.000`) y lo que calcula el backend se redondea (CA-RF06-193):

| Dónde | Muestra centavos (D5) | Redondea al peso |
|---|---|---|
| Registro de ingreso o egreso: resumen (por pasos y escritorio) y aviso «Registramos tu gasto/ingreso…» | el valor | — |
| Compra con tarjeta: resumen y aviso «Registramos tu compra…» | el valor | la cuota |
| Avance en efectivo: resumen y aviso «Registramos tu avance…» | el valor | la cuota |
| Préstamo: resumen y aviso «… te prestó…» | el valor y el interés en pesos | — |
| Pago de tarjeta: aviso «Registramos tu pago…» (no tiene resumen) | el valor | lo que falta o sobra frente al estimado |
| Abono: aviso «Registramos tu abono…» (no tiene resumen) | el valor | el saldo |
| Gasto fijo y su pago: no tienen resumen ni aviso con el valor | — | la lista y el total pendiente |

### CA-RF06-193 — Listas, totales y reportes redondean al peso

- **Dado** un movimiento de `1500.75`
- **Cuando** lo veo en una lista, un total, un reporte o el diálogo de eliminar
- **Entonces** dice `$ 1.501`, como hoy.

---

## 6. Accesibilidad e idioma

### CA-RF06-194 — El lector de pantalla y el teclado

- **Dado** un campo de valor
- **Cuando** lo enfoco
- **Entonces** se anuncia con su nombre de hoy («Monto en pesos», «Monto», etc.) y lo que se ve (`$ 1.500,75`); se abre el teclado numérico, sin necesitar punto ni coma.

### CA-RF06-195 — En inglés el formato es el mismo (D7)

- **Dado** el dispositivo en inglés
- **Cuando** escribo `150075`
- **Entonces** se ve `$ 1.500,75`, se anuncia «Amount in pesos» y se envía `1500.75`.

### CA-RF06-197 — Cada campo abre el teclado que le corresponde

- **Dado** un formulario en el móvil
- **Cuando** toco un campo
- **Entonces** se abre el teclado de lo que ahí se escribe:

| Campo | Teclado |
|---|---|
| Valores en pesos | Numérico, sin punto ni coma |
| Día de corte, día de pago, día del mes y número de cuotas | Numérico |
| Tasas y porcentajes | Numérico con decimales |
| Nombres, notas, descripciones y búsquedas | Texto |

---

## Criterios vigentes que este cambio sustituye o cambia

| Criterio | Qué cambia |
|---|---|
| CA-RF06-123 y 124, y D3 de #147 (`14-borrador-registro.md`) | Se sustituyen: la coma y el punto ya no cuentan (CA-RF06-176 a 180). |
| CA-RF06-127 | «0,50» ahora sí habilita (183); la coma ya no se arrastra porque no existe. |
| CA-RNF05-137 | Muestra centavos; el tope pasa de 12 cifras a 999.999.999.999,00. |
| CA-RF08-01 | El valor trae `$ 45.000,00`. |
| CA-RF21-F09, F10, F15 | `$ 0,00`, `$ 1.500.000,00` y la escritura nueva. |
| CA-RF23-F12, F13, F14 y D3 de `04-ahorro-real.md` | Deja de ser «pesos enteros». |
| CA-RF28-F03 | Sigue siendo «solo dígitos», pero entran como centavos. |
| CA-RF29-F13 | El marcador pasa a `$ 0,00`. |
| CA-RF32-F02, F04, F08 y D3 de `05-pago-de-tarjeta.md` | `$ 0,00`; se pueden pagar centavos; el sugerido se ve `$ 346.270,00`. |
| CA-RF33-10 y CA-RF33-14 (#163) | El campo trae `$ 1.254.700,00`; un guardado de `1254700.5` se ve `$ 1.254.700,50`, no `$ 1.254.701`. |
| CA-RF37-F05, F07 y D14 de `06-abonos.md` | `$ 0,00` y la escritura nueva; el límite de «saldo terminado en ,5» deja de existir (se puede abonar `101,50`). |
| CA-RF40-F03, F09, F13 | `$ 0,00` y `$ 120.000,00`. D15 sigue vigente; los centavos ahora se ven. |
| CA-RF44-F23, F26, F32 | `$ 0,00`, `$ 3.500.000,00` y la escritura nueva. |
| CA-RF45-F07, F08, F12 y la nota «solo el monto se redondea al peso» | `$ 0,00`, centavos visibles y la escritura nueva. |
| CA-RF48-F09, F11, D2 y D10 de `05-card-debt.md` | El cupo se ve con centavos (`$ 1.500.000,50`, `$ 0,00`). |

---

## Decisiones (resueltas, 2026-12-30)

- **D1 — Pegar:** pegar es como teclear; solo cuentan las cifras (`45000` → `$ 450,00`; `1.500` → `$ 15,00`; `1500.5` → `$ 150,05`).
- **D2 — Cupo opcional vacío:** en blanco hasta la primera cifra.
- **D3 — Borrar sobre un cero guardado:** borrar una vez lo vacía.
- **D4 — Valores menores de un peso:** se permiten; en las listas se ven `$ 0`.
- **D5 — Centavos en resúmenes y avisos:** se muestran solo si no son cero.
- **D6 — Sugerido del pago de tarjeta:** redondeado al peso, igual a la cifra del detalle.
- **D7 — Inglés:** `$ 1.500,75` en ambos idiomas.

> Límite conocido (sin cambio en la app): los saldos de deuda y de presupuesto se muestran redondeados, así que un saldo de `100,50` se ve `$ 101` y uno de `0,25` se ve `$ 0`.

> Nota sin prueba automática: el cursor queda al final del campo, así las cifras siempre entran por la derecha; Jest no mueve el cursor, se revisa usando la app en web, iPhone y Android.

---

## 7. El número grande del paso 1

### CA-RNF05-194 — El valor se ve entero en una pantalla angosta

> Agregado por hallazgo en el navegador (2026-12-30), aceptado por el desarrollador.

- **Dado** el paso 1 del registro («Monto en pesos») en una pantalla de 320 px
- **Cuando** tecleo, pego o recupero de un borrador un valor
- **Entonces** hasta `$ 15.000.000,00` la letra queda como hoy (36 px).
- **Y** con cifras más largas se reduce para que el valor se vea entero, hasta `$ 999.999.999.999,00` (como máximo 28 px), sin bajar de 24 px.
- **Y** al borrar hasta `$ 15.000.000,00` o menos vuelve al tamaño normal.
- **Y** los demás campos de valor no cambian.
