# Criterios de aceptación — 17. Carga y accesibilidad de la web (Lighthouse)

Estado: Aprobado (2026-12-29). Issue #158, modo ligero.

Fallos medidos con Lighthouse sobre la exportación web de producción. Cumple RNF-02 (carga), RNF-05 (web) y RNF-06 (accesibilidad básica).

Convenciones:

- «Móvil» = 360 px; «escritorio» = 1280 px.
- Las pruebas `web-*.test.tsx` dibujan la app real con react-native-web en un DOM y miran lo que recibe el navegador (texto, título, roles y nombres).
- El backend responde error en esas pruebas: nada de lo de aquí depende de los datos (vale también con el arranque en frío de Render).
- No hay botones de guardar ni de borrar, ni estados vacíos nuevos: no aplican el doble toque ni el vacío.
- Los tiempos y los saltos de la página (LCP y CLS) no se prueban con Jest: se miden con Lighthouse.

## Decisiones

- **D1 — Decidido (2026-12-29).** título de pestaña «Pantalla · Aequo», con el título que ya muestra cada pantalla; los detalles usan el de su sección, sin datos del usuario (nombre de tarjeta o de acreedor); mientras carga, «Aequo».

- **D2 — Decidido (2026-12-29).** en el filtro sin fecha, el dibujo «dd/mm/aaaa» queda oculto para el lector de pantalla y el nombre sigue siendo «Desde: sin fecha». Así no hay que cambiar pruebas anteriores.

- **D3 — Decidido (2026-12-29).** la zona principal existe en todas las pantallas, también en móvil y en el login.

- **D4 — Decidido (2026-12-29).** texto de la descripción de la web (solo en español, como el HTML exportado). Texto: «Aequo: registra tus ingresos y egresos y mira en qué se va tu dinero. El equilibrio de tus finanzas personales.»

- **D5 — Decidido (2026-12-29).** el alto mínimo de los paneles de Reportes vale en móvil y escritorio, y también para el error y el vacío (así la tarjeta no se encoge al terminar). El alto es el que dé la medición.

---

## Carga (RNF-02)

### CA-RNF02-01 — Mientras se lee la sesión se ve la marca

- **Dado** que la app aún está leyendo la sesión guardada, en móvil o en escritorio
- **Cuando** el usuario espera
- **Entonces** ve «Aequo» y el indicador de carga, sin el login ni la navegación (así «Aequo» queda también en el HTML exportado).

### CA-RNF02-02 — Los paneles de Reportes reservan su alto mientras cargan

- **Dado** la pantalla Reportes con los datos aún sin llegar
- **Cuando** llegan
- **Entonces** las tarjetas no se empujan de forma apreciable (CLS menor que 0,1 en escritorio).
- **Sin prueba en Jest:** el alto solo se ve midiendo. Se verifica con Lighthouse. Que cada tarjeta muestre su título y su indicador mientras carga ya lo cubren las pruebas de Reportes.

---

## Web (RNF-05)

### CA-RNF05-184 — Cada pantalla pone su título en la pestaña

- **Dado** una sesión activa
- **Cuando** el usuario abre una pantalla
- **Entonces** la pestaña del navegador se llama «<pantalla> · Aequo»:

| Ruta | Pantalla |
|---|---|
| `/` | Inicio |
| `/transactions` | Movimientos |
| `/reports` | Reportes |
| `/categories` | Mis categorías |
| `/savings-goal` | Meta de ahorro |
| `/cards` y `/cards/<id>` | Mis tarjetas |
| `/cards/<id>/charges` | Cargos fijos |
| `/loans` | Mis préstamos |
| `/loans/<id>` | Préstamo |
| `/new-loan` | Nuevo préstamo |
| `/cash-advance` | Avance en efectivo |
| `/budget` | Presupuesto |
| `/budget-limits` | Límites por categoría |
| `/recurring-incomes` | Ingresos recurrentes |
| `/contributions` | Seguridad social |
| `/profile` | Perfil |
| registro de ingreso / de egreso | Registrar ingreso / Registrar egreso |
| ruta que no existe | Pantalla no encontrada |

### CA-RNF05-185 — Título del login

- **Dado** que no hay sesión
- **Cuando** el usuario ve el login
- **Entonces** la pestaña se llama «Iniciar sesión · Aequo».

### CA-RNF05-186 — Título mientras carga

- **Dado** que la app lee la sesión
- **Entonces** la pestaña se llama «Aequo».

### CA-RNF05-187 — El título sigue a la pantalla

- **Dado** el Inicio
- **Cuando** el usuario pasa a otra pantalla y vuelve
- **Entonces** la pestaña muestra cada vez el título de la pantalla que se ve.

### CA-RNF05-188 — El título está en el idioma del dispositivo

- **Dado** un dispositivo en inglés
- **Entonces** la pestaña usa el título en inglés («Reports · Aequo», «Transactions · Aequo»).

### CA-RNF05-189 — La web tiene descripción

- **Dado** la web exportada
- **Entonces** tiene una sola descripción de la página, que nombra a Aequo y las finanzas personales.

---

## Accesibilidad (RNF-06)

### CA-RNF06-07 — Las listas de pestañas solo tienen pestañas

- **Dado** la barra inferior en móvil (y las pestañas de Reportes)
- **Entonces** cada lista de pestañas tiene solo pestañas y cada pestaña está en una lista; «Registrar movimiento» sigue siendo un botón, en el centro de la barra.

### CA-RNF06-08 — El paso del registro se anuncia

- **Dado** el primer paso del registro en móvil
- **Entonces** «Paso 1 de 5» está en un elemento cuyo rol admite nombre.

### CA-RNF06-09 — Botón de Google

- **Dado** el login
- **Entonces** el botón se llama «Continuar con Google» y la «G» decorativa no cuenta como texto del botón para el lector de pantalla.

### CA-RNF06-10 — Filtros «Desde» y «Hasta»

- **Dado** Movimientos, con un filtro vacío o con fecha
- **Entonces** el nombre del control empieza por «Desde» o «Hasta» y contiene el texto que el lector de pantalla encuentra dentro; el filtro vacío sigue mostrando «dd/mm/aaaa».

### CA-RNF06-11 — Zona principal

- **Dado** cualquier pantalla, en móvil o escritorio, con o sin sesión
- **Entonces** hay una sola zona principal con el contenido de la pantalla, sin la barra lateral ni la inferior.
