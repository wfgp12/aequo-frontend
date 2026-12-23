# Criterios de aceptación — 7. Indicadores por rango en el Inicio y en Reportes (paquete #123)

Estado: Aprobado (2026-12-23, por delegación del desarrollador en el arquitecto). Paquete #123, modo ligero (lo implementa el arquitecto).

Sigue a `07-indicators.md` (indicadores del mes, CA-RF43-F01 a F28) y a `03-inicio.md`. El backend ya entrega `GET /indicators?from=YYYY-MM-DD&to=YYYY-MM-DD` (`coordination/contracts/indicadores.md`, «Ampliación … rango con from y to», implementado en el PR #109 del backend). Aquí el frontend lo usa en dos sitios: **el Inicio en modo Rango** (3, 6 y 12 meses) y **la pestaña «Rango» de Reportes**. Antes ninguno de los dos pedía indicadores por rango (decisión del 2026-12-18, opción A, que este paquete reemplaza).

**Numeración:** serie CA-RF43-Fnn, a continuación de `07-indicators.md` (F01 a F28): F29 a F45.

**Reglas que no cambian** (las de `07-indicators.md`): RNF-11 (la app no suma, resta ni calcula montos ni porcentajes: muestra lo que da el backend y solo redondea al mostrar); el dinero recibido va siempre aparte y nunca se llama ingreso (ADR-014); un porcentaje `null` es «sin base» y nunca se ve como 0 %; el `401` lo resuelve el cliente HTTP (cierra la sesión y se ve el login, sin aviso propio); los avisos de error nunca muestran el `message` del servidor. Lo que protege el modo Mes (Inicio y Reportes) no cambia.

## Decisiones (tomadas por el arquitecto, por delegación, el 2026-12-23)

- **D1 — Decidido.** `getIndicators(month?)` queda igual. Se agrega `getIndicatorsRange(from, to)` en `@/lib/api/indicators` (nombre fijado aquí; las pruebas lo ejercitan por ese módulo): `GET /indicators?from=…&to=…` con `X-Time-Zone` como las demás, y el tipo `IndicatorsRange` (como `Indicators` pero con `from` y `to` en lugar de `period`).
- **D2 — Decidido.** Inicio, modo Rango (3, 6 y 12 meses, del día 1 del mes más antiguo a hoy): «Balance del periodo» sigue saliendo de `GET /reports/period`. «Ingresos» muestra el ingreso propio (`ownIncome`) del rango y, debajo, la línea del dinero recibido solo si `borrowedMoney` > 0 (igual que en modo Mes; el texto de hoy es «+ $ X de dinero recibido»). «Egresos» muestra `expenses` del rango (incluye pagos de tarjeta y abonos a deudas). «Ingresos» y «Egresos» salen de UNA consulta de indicadores; el balance, de la suya; cada una carga y falla por separado.
- **D3 — Decidido.** Reportes, pestaña «Rango»: se muestra el panel de indicadores del rango elegido, con las mismas filas que en «Mes» y en el mismo lugar (primero, encima de «Ingresos vs egresos»). Cambiar «Desde» o «Hasta» vuelve a pedir; una respuesta atrasada de un rango anterior no pisa a la última; con aviso del rango (falta una fecha o «Desde» después de «Hasta») no se pide nada.
- **D4 — Decidido.** En «Rango» el panel no dice «mes». Textos nuevos (es / en): título «Indicadores del periodo» / «This period's indicators»; la fila «Te quedó en el periodo» / «Left this period»; «En este periodo gastaste más de lo que ganaste.» / «This period you spent more than you earned.»; «Sin ingreso en este periodo, no podemos calcular los porcentajes.» / «With no income this period, we can't calculate the percentages.» Se reutilizan los demás (la ayuda de «Lo que salió», las notas de aportes y de dinero recibido, el vacío «No hay movimientos en este periodo.»): ninguno dice «mes».
- **D5 — Decidido.** Un fallo (también el 400 por pasar de 120 meses) se muestra con el aviso de la tarjeta o del panel y «Reintentar», sin el mensaje del servidor; un 401 no muestra aviso propio. Un rango sin datos (ceros y `null`) usa el estado vacío del panel.
- **D6 — Decidido (fuera de alcance).** La tarjeta de ahorro en modo Rango del Inicio (no existe hoy), las demás tarjetas de Reportes y cualquier cálculo en el cliente.
- **D7 — Decidido.** Lo que protege el comportamiento del modo Mes del Inicio y de Reportes no cambia.

## Criterios existentes que cambian en este paquete

| Criterio | Antes | Ahora |
|---|---|---|
| `03-inicio.md` CA-RF20-40 | En Rango solo se pedía `reports/period`; no se pedían indicadores | Se piden `reports/period` y `indicators?from&to`; no se piden ahorro ni comparación |
| `03-inicio.md` CA-RF20-41 | «Ingresos» y «Egresos» eran `income` y `expenses` del reporte (limitación D10) | Son `ownIncome` y `expenses` de los indicadores del rango; la limitación de D10 desaparece |
| `03-inicio.md` CA-RF20-54 | Una sola consulta caída tumbaba las tres tarjetas | El reporte falla solo en «Balance del periodo»; los indicadores, solo en «Ingresos» y «Egresos» |
| `03-inicio.md` D3 y D10 (y la nota de CA-RF20-19) | Fuente de «Egresos» en Rango: `/reports/period` | Fuente: `GET /indicators?from&to` |
| `07-indicators.md` CA-RF43-F02 | En «Rango» el bloque desaparece y no se pide nada | En «Rango» el bloque pasa a ser el del periodo y se piden los indicadores del rango (no los del mes) |
| `03-reportes-escritorio.md` CA-RNF05-128 y CA-RNF05-134 | «Rango» sin indicadores | «Rango» con «Indicadores del periodo» primero (escritorio y móvil) |

Las pruebas de esos criterios se actualizaron: `__tests__/home-range.test.tsx` (40, 41 y 54), `__tests__/indicators-reports.test.tsx` (F02), `__tests__/reports-desktop.test.tsx` (128 y 134). Las simulaciones del módulo `@/lib/api/indicators` de `reports-screen`, `reports-desktop` e `indicators-reports` ganaron `getIndicatorsRange`.

---

# El adaptador `getIndicatorsRange`

### CA-RF43-F29 — Con un rango se piden las dos fechas

- **Dado** una sesión vigente
- **Cuando** se llama a `getIndicatorsRange('2026-07-01', '2026-09-17')`
- **Entonces** se hace `GET /indicators?from=2026-07-01&to=2026-09-17` (en ese orden, sin `month`) con el JWT propio y `X-Time-Zone` con la zona del dispositivo, sin cuerpo y **sin** `Idempotency-Key` (es una lectura repetible). Otras fechas cambian la URL.

### CA-RF43-F30 — La respuesta llega tal cual

- **Dado** que el backend responde `200` con diez claves (`from`, `to` y las ocho cifras)
- **Cuando** el adaptador devuelve el resultado
- **Entonces** entrega las diez claves con los mismos valores (sin `period`), sin redondear ni recalcular, y el `null` llega como `null`. Un rango sin datos llega con ceros y los dos porcentajes `null`.

### CA-RF43-F31 — Errores

- **Dado** una sesión vigente
- **Cuando** el backend responde un error o no responde
- **Entonces** `400` `VALIDATION_ERROR` (por ejemplo, más de 120 meses) llega como `ApiError` con su estado, su `code` y su `message`; `500` como `ApiError` con su estado; y sin conexión (o una respuesta que no es JSON) como `NetworkError`.

### CA-RF43-F32 — Un 401 cierra la sesión

- **Dado** que el backend responde `401` `INVALID_SESSION`
- **Cuando** se llama a `getIndicatorsRange`
- **Entonces** se cierra la sesión local y quien llamó recibe un `ApiError` 401; si ya no hay sesión (o venció localmente), no se llama al backend. El adaptador por mes no cambia (CA-RF43-F24).

---

# El Inicio en modo Rango

### CA-RF43-F33 — «Ingresos» y «Egresos» salen de los indicadores del rango

- **Dado** el Inicio en modo Rango (3 meses, hoy 17 de septiembre de 2026)
- **Cuando** termina de cargar
- **Entonces** «Ingresos» muestra el `ownIncome` del rango y «Egresos» su `expenses` (el que incluye pagos de tarjeta y abonos a deudas), de una sola consulta `GET /indicators?from=2026-07-01&to=2026-09-17`, sin `month`; «Balance del periodo» sigue saliendo de `reports/period`. En escritorio, igual. Un rango sin movimientos muestra «$ 0» sin aviso.

### CA-RF43-F34 — El dinero recibido va aparte

- **Dado** que los indicadores del rango traen `borrowedMoney` 1000000
- **Cuando** el Inicio muestra «Ingresos»
- **Entonces** debajo del monto ve «+ $ 1.000.000 de dinero recibido» y el monto no lo suma; con `borrowedMoney` 0 no hay línea.

### CA-RF43-F35 — Cambiar de periodo

- **Dado** el modo Rango
- **Cuando** el usuario elige «6 meses» o «12 meses», o vuelve a «Mes»
- **Entonces** se piden los indicadores con las fechas de ese periodo (`from=2026-04-01` o `from=2025-10-01`, `to=2026-09-17`) y se ven sus cifras; mientras llegan no se ven las del periodo anterior, una respuesta atrasada de un periodo anterior no pisa a la última, y al volver a «Mes» se pide el mes (`indicators?month=2026-09`) y no quedan cifras del rango.

### CA-RF43-F36 — Cada tarjeta carga y falla por su cuenta

- **Dado** el modo Rango
- **Cuando** los indicadores del rango cargan, fallan (500, sin conexión o 400 por más de 120 meses) o responden 401
- **Entonces** «Ingresos» y «Egresos» muestran su indicador de carga y, si fallan, su aviso con «Reintentar ingresos» / «Reintentar egresos» (sin mostrar lo que dice el servidor), mientras «Balance del periodo» se ve; tocar «Reintentar» hace una sola consulta nueva de indicadores y ninguna otra. Si falla el reporte del periodo, solo «Balance del periodo» muestra su aviso. Con un 401 la sesión se cierra, se ve el login y no hay avisos propios.

---

# Reportes, pestaña «Rango»

### CA-RF43-F37 — Dónde se ve y qué pide

- **Dado** Reportes en la pestaña «Rango» (por defecto, del primero del mes a hoy)
- **Cuando** el usuario la abre
- **Entonces** ve «Indicadores del periodo» (una sola vez, sin «Indicadores del mes») encima de «Ingresos vs egresos», se piden las fechas del rango una sola vez con `getIndicatorsRange(desde, hasta)`, no se piden los indicadores del mes ni el progreso del ahorro y las otras tarjetas piden lo de siempre. Al volver a «Mes» se pide el mes elegido y el título vuelve a ser «Indicadores del mes».

### CA-RF43-F38 — Qué muestra

- **Dado** que el backend responde los indicadores del rango
- **Cuando** el panel los muestra
- **Entonces** ve las mismas filas y reglas que en «Mes», en este orden: «Ingreso propio», con aportes «Aportes descontados» e «Ingreso neto», «Lo que salió» con su ayuda, «Te quedó en el periodo», «Gastado de tu ingreso», «Ahorrado de tu ingreso» y, si `borrowedMoney` > 0, «Dinero recibido» aparte con su nota. Los montos se redondean al peso; con `committedPercentage` mayor que 100 ve «En este periodo gastaste más de lo que ganaste.» y el ahorro negativo; con porcentajes `null` ve «Sin ingreso en este periodo, no podemos calcular los porcentajes.» y nunca «0 %»; un 0 real con ingreso se ve «0 %». La app no calcula nada.

### CA-RF43-F39 — Cambiar «Desde» o «Hasta»

- **Dado** el panel del rango
- **Cuando** el usuario elige otro «Desde» u otro «Hasta»
- **Entonces** se piden los indicadores con las fechas nuevas, se ve el indicador de carga sin las cifras del rango anterior, y una respuesta (o un error) atrasada de un rango anterior no pisa a la última.

### CA-RF43-F40 — Con aviso del rango no se pide nada

- **Dado** que falta una fecha o «Desde» queda después de «Hasta»
- **Cuando** Reportes muestra el aviso del rango
- **Entonces** no se pide nada de indicadores ni se ve el panel; al corregir las fechas se pide el rango nuevo una sola vez.

### CA-RF43-F41 — Carga, error, 401 y vacío

- **Dado** el panel del rango
- **Cuando** carga, falla, responde 401 o el rango no tiene datos
- **Entonces** mientras carga ve el título y «Cargando tus indicadores»; si falla (500, sin conexión o 400 por más de 120 meses) ve el aviso general («No pudimos cargar tus indicadores…» o el de sin conexión) con «Reintentar», sin el mensaje del servidor; con 401 no hay aviso propio; «Reintentar» pide solo los indicadores, con las fechas que muestran los filtros; un rango con ceros dice «No hay movimientos en este periodo.» sin filas ni «0 %».

### CA-RF43-F42 — Independiente de las otras tarjetas

- **Dado** la pestaña «Rango»
- **Cuando** el panel falla o falla otra tarjeta
- **Entonces** las demás se ven con sus datos, «Reintentar» de otra tarjeta no vuelve a pedir los indicadores, y «Ingresos vs egresos» sigue sin mostrar el dinero recibido (solo lo dice el panel, una vez).

### CA-RF43-F43 — En «Rango» ningún texto del bloque habla del mes

- **Dado** el panel del rango con aportes, dinero recibido y gastando de más
- **Cuando** el usuario lo lee
- **Entonces** no hay «Indicadores del mes», «Te quedó este mes», «Este mes gastaste más de lo que ganaste.» ni «Sin ingreso este mes…»; en «Mes» siguen igual que hoy.

### CA-RF43-F44 — En inglés

- **Dado** el dispositivo en inglés
- **Cuando** el usuario abre la pestaña «Range»
- **Entonces** el bloque dice «This period's indicators», «Left this period», «This period you spent more than you earned.» y «With no income this period, we can't calculate the percentages.»; el estado de carga, el vacío («No transactions in this period.») y el aviso de fallo con «Try again» salen en inglés, y no queda ningún texto en español.

### CA-RF43-F45 — Lectura en voz alta

- **Dado** el panel del rango
- **Cuando** un lector de pantalla lo recorre
- **Entonces** el título se anuncia como encabezado y cada fila como una sola frase «etiqueta, valor» (por ejemplo «Te quedó en el periodo, $ 1.244.340»).

## Datos de ejemplo

`getIndicatorsRange('2026-12-01', '2026-12-18')` para los ejemplos de Reportes (hoy es el 18 de diciembre de 2026):

| Ejemplo | `ownIncome` | `deductedContributions` | `netOwnIncome` | `borrowedMoney` | `expenses` | `savings` | `committedPercentage` | `savedPercentage` |
|---|---|---|---|---|---|---|---|---|
| A. Con aportes y dinero recibido | 3500000 | 255660 | 3244340 | 1000000 | 2000000 | 1244340 | 61,648 | 38,352 |
| B. Sin aportes ni dinero recibido | 3000000 | 0 | 3000000 | 0 | 2550000 | 450000 | 85 | 15 |
| C. Rango vacío | 0 | 0 | 0 | 0 | 0 | 0 | `null` | `null` |

Para el Inicio (hoy 17 de septiembre de 2026): rango de 3 meses, `ownIncome` 10500000 y `expenses` 7300000 (distintos de los 10200000 y 7020000 de `reports/period`, para ver de dónde sale cada cifra); de 6 meses, 21000000 y 14600000; de 12 meses, 42000000 y 29200000.

## No cubierto por pruebas

- Colores, tamaños, áreas de toque de 44 px, contraste y foco: revisión visual.
- La disposición del panel en escritorio más allá del orden (a todo el ancho): se prueba el orden, no las medidas.
- El tope de 120 meses lo valida el backend: el cliente no lo comprueba; las pruebas solo verifican que un 400 se muestra como un fallo normal.
