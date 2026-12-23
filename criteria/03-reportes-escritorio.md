# Criterios de aceptación — Escritorio de Reportes (cabecera y orden de tarjetas) · issue #122

Estado: Aprobado (2026-12-23, por delegación del desarrollador en el arquitecto). Paquete #122, modo ligero.

Cumple RNF-05 (la misma interfaz en web de escritorio, Android e iOS) y RNF-04 (lenguaje cotidiano). Diseño: Figma «Aequo — Design System», marco «Reportes — Escritorio (v2, con deuda y presupuesto)» (37:836); captura en `docs/ui/figma/reports-desktop-37-836.jpg`.

**Numeración:** serie CA-RNF05, desde el 127 (119 a 126: Perfil).

Hoy «Reportes» es una columna de móvil: el título, las pestañas «Mes» | «Rango», el selector de mes (o los filtros de fechas) y las tarjetas en este orden: indicadores del mes (solo en «Mes»), ingresos frente a egresos, egresos por categoría, evolución del balance y comparación de meses. El contenido y el comportamiento (`03-reportes-dashboard.md`, `03-reportes-comparacion.md`, `03-reportes-evolucion.md`, `03-reportes-por-categoria.md`, `07-indicators.md`) **no cambian**: aquí solo se dice dónde se ve cada cosa en escritorio.

## Decisiones (tomadas por el arquitecto, por delegación, el 2026-12-23)

- **D1 — Decidido.** Escritorio = ancho de 768 px o más. En móvil Reportes queda como hoy (no regresión).
- **D2 — Decidido.** Cabecera: el título «Reportes» y, en la misma fila, las pestañas «Mes» | «Rango» y, en «Mes», el selector de mes («Mes anterior», «Septiembre 2026», «Mes siguiente»). En «Rango», los filtros «Desde» y «Hasta» van en una fila debajo de la cabecera.
- **D3 — Decidido.** Las tarjetas, en este orden en pantalla: indicadores del mes (solo en «Mes»), «Ingresos vs egresos», «Evolución del balance», «Egresos por categoría» y «Comparar meses». (En móvil el orden es otro y no cambia.) La distribución en dos columnas, con los indicadores a todo el ancho, no se prueba (son medidas): solo el orden.
- **D4 — Decidido.** Cada tarjeta carga y falla por separado, con su «Reintentar», como hoy. Los avisos del rango («Elige las dos fechas…» y «Desde» después de «Hasta») reemplazan las tarjetas, igual que en móvil. Cambiar de pestaña conserva lo elegido, como hoy.
- **D5 — Decidido (fuera de alcance).** «Egresos por método de pago», «Presupuesto del mes» y «Deuda total» del Figma (no existen en la app y necesitan datos del backend) y cualquier cambio de textos o de cómo se cargan los datos. Tampoco se prueban medidas ni colores. No hay textos nuevos.

## Escritorio

### CA-RNF05-127 — En «Mes» se ve la cabecera y las tarjetas en el orden de escritorio

- **Dado** una sesión activa, en escritorio (1280 px), el 17 de septiembre de 2026
- **Cuando** el usuario abre «Reportes»
- **Entonces** ve, en este orden, el título «Reportes» (una sola vez), las pestañas «Mes» (elegida) y «Rango», el mes «Septiembre 2026» con «Mes anterior» y «Mes siguiente», y las tarjetas «Indicadores del mes», «Ingresos vs egresos», «Evolución del balance», «Egresos por categoría» y «Comparar meses».

> Cambian en el paquete #123 (`07-indicators-rango.md`): CA-RNF05-128 y CA-RNF05-134 ya no dicen «Rango sin indicadores»: en «Rango» el bloque «Indicadores del periodo» va primero, encima de «Ingresos vs egresos» (en escritorio, a todo el ancho).

### CA-RNF05-128 — En «Rango» los filtros van bajo la cabecera, sin indicadores

- **Dado** «Reportes» en escritorio
- **Cuando** el usuario toca la pestaña «Rango»
- **Entonces** ve el título, las pestañas, «Desde: 01/09/2026» y «Hasta: 17/09/2026» en ese orden; no ve «Indicadores del mes» ni «Mes siguiente»; y las tarjetas van en este orden: «Ingresos vs egresos», «Evolución del balance», «Egresos por categoría» y «Comparar meses».

### CA-RNF05-129 — Cada tarjeta carga por separado

- **Dado** «Reportes» en escritorio con las consultas todavía sin responder
- **Cuando** el usuario mira la pantalla
- **Entonces** ve el título y un indicador de carga propio por tarjeta: «Cargando ingresos y egresos», «Cargando egresos por categoría», «Cargando evolución del balance» y «Cargando comparación de meses».

### CA-RNF05-130 — Si una tarjeta falla, las demás se ven y su «Reintentar» pide solo esa

- **Dado** «Reportes» en escritorio donde falla «Ingresos vs egresos»
- **Cuando** el usuario mira la pantalla y toca «Reintentar»
- **Entonces** ve «No pudimos cargar tus ingresos y egresos. Inténtalo de nuevo en unos minutos.» con un solo «Reintentar», y las demás tarjetas ya están a la vista; al tocarlo se vuelve a pedir solo esa consulta y aparece su gráfica.

### CA-RNF05-131 — El aviso de las fechas reemplaza las tarjetas

- **Dado** «Reportes» en escritorio, en «Rango»
- **Cuando** el usuario quita la fecha «Hasta»
- **Entonces** ve «Elige las dos fechas para ver tu reporte.» en lugar de las tarjetas, y las pestañas siguen a la vista.

### CA-RNF05-132 — Cambiar de mes y de pestaña conserva lo elegido

- **Dado** «Reportes» en escritorio
- **Cuando** el usuario toca «Mes anterior», va a «Rango» y vuelve a «Mes»
- **Entonces** se piden los datos de agosto de 2026 y, al volver a «Mes», sigue en agosto y vuelve a verse «Indicadores del mes».

## Móvil: no cambia

### CA-RNF05-133 — En móvil las tarjetas siguen en su orden de hoy

- **Dado** «Reportes» en móvil (360 px)
- **Cuando** el usuario la abre
- **Entonces** ve el título, las pestañas, el mes, y las tarjetas «Indicadores del mes», «Ingresos vs egresos», «Egresos por categoría», «Evolución del balance» y «Comparar meses», en ese orden.

### CA-RNF05-134 — En móvil «Rango» sigue sin indicadores y con los filtros bajo las pestañas

- **Dado** «Reportes» en móvil
- **Cuando** el usuario toca «Rango»
- **Entonces** ve el título, las pestañas, «Desde», «Hasta» y «Ingresos vs egresos», en ese orden, y no ve «Indicadores del mes».

## Fuera de alcance de estas pruebas (los revisa la puerta B)

Las medidas (título, pestañas y mes en una sola fila; dos columnas con los indicadores a todo el ancho), el fondo y los bordes de las tarjetas, los colores y lo dicho en D5.

> Pendiente de decisión: en la cabecera de escritorio del Figma las pestañas y el mes van a la derecha del título; las pruebas solo piden el orden título, pestañas, mes.
