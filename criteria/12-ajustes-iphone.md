# Criterios de aceptación — Ajustes tras probar en el iPhone · issue #138

Estado: Aprobado por delegación del arquitecto para escribir las pruebas (decisiones del arquitecto «Decidido»; las del tester, marcadas, quedan por aprobar). Paquete #138, modo ligero. Rama `fix/138-ajustes-iphone`.

Cumple RNF-04 (lenguaje cotidiano), RNF-05 (la misma interfaz en web y móvil) y RNF-06 (accesibilidad básica). No cambia ningún contrato con el backend: todo es de interfaz. **Numeración:** serie CA-RF49 provisional de este paquete (cruza varios módulos: sesión, navegación, hojas, abonos, confirmaciones, teclado y campos de texto); no existe un RF-49 en el documento de requisitos, el arquitecto decide si se renombra.

## Decisiones

### Del arquitecto — Decidido

- **D1 — Sesión de prueba.** La sesión que se abre con «Entrar con sesión de prueba» se guarda con `test: true` (la de Google, sin ese dato). Con ella, Perfil (móvil y escritorio), la hoja «Más» y la barra lateral **no** ofrecen «Cerrar sesión»; Perfil **no** ofrece «Eliminar mi cuenta» ni muestra la nota de Google, y en «Inicio de sesión» dice «Sesión de prueba» en lugar de «Google». Con una sesión normal todo sigue como estaba.
- **D2 — Tocar la vista en la que ya estás.** Tocar su pestaña de la barra inferior, su enlace de la barra lateral o su fila en «Más» no vuelve a navegar a ella (en «Más» la hoja igual se cierra).
- **D3 — Fondo de las hojas.** Tocar el fondo (`testID` `sheet-backdrop`) cierra «+», «Más», las hojas de formulario (por ejemplo, abono y tarjeta), la de categoría y la de edición de un movimiento en móvil. En la hoja de abono, mientras guarda, tocar el fondo no la cierra. Los diálogos de confirmación no se cierran tocando fuera. El `Modal` de esas hojas usa `animationType="fade"` (el fondo no se desliza).
- **D4 — Abono antes del préstamo.** Con una fecha anterior a la del préstamo más antiguo de la deuda no se llama al backend y sale «El abono no puede ser anterior al préstamo (<fecha en letras como la muestra la app>).». El mismo día del préstamo sí se guarda.
- **D5 — Marca de éxito.** La confirmación «¡Listo!» (movimiento, compra con tarjeta, préstamo, avance, pago de tarjeta y abono) muestra una marca de éxito con `testID` `success-check`; es decorativa (no la lee el lector de pantalla).
- **D6 — Teclado.** En el primer paso del registro (móvil), tocar fuera del monto cierra el teclado (`Keyboard.dismiss`).
- **D7 — Placeholder en iOS.** Los campos de texto de la app llevan `lineBreakModeIOS="tail"` y conservan su placeholder gris (#757B81).

### Del tester — por aprobar

- **D8 — Cómo se escribe «la fecha en letras».** Es la misma de la fecha elegida en el selector de fecha de la hoja: con el día de la semana, «sábado, 15 de agosto de 2026». El aviso completo es «El abono no puede ser anterior al préstamo (sábado, 15 de agosto de 2026).». El calendario sigue sin restringir días (CA-RF37-F08): el aviso sale al guardar, no al elegir.
- **D9 — Texto en inglés.** «Sesión de prueba» se llama «Test session» con el dispositivo en inglés.
- **D10 — Qué es «fuera del monto» (D6 del arquitecto).** Para la prueba, tocar la pregunta del paso («¿Cuánto gastaste?»). Cualquier zona del paso fuera del campo del monto y del botón «Siguiente» debe cerrar el teclado; la prueba no fija cuál.
- **D11 — La hoja «Más» conserva su botón «Cerrar».** Con la sesión de prueba solo desaparece «Cerrar sesión»; «Cerrar» (el de cerrar la hoja) sigue.
- **D12 — Lo que se prueba del placeholder.** Una muestra: el monto, un campo de hoja de formulario, la nota del registro, el buscador de categorías y el nombre de «Nueva categoría». Cualquier otro campo de texto debería cumplirlo igual.

## Pruebas vigentes que cambian con este paquete

Ninguna cambia de expectativa. `__tests__/helpers/navigation.tsx` (`saveSession` y `openApp`) gana la opción `test` para guardar una sesión de prueba. Pruebas nuevas, todas en archivos propios (ver «Pruebas»); lo que ya se cumple hoy queda en verde y se señala como protección.

## Sesión de prueba

### CA-RF49-01 — La sesión de prueba se guarda como tal

- **Dado** el desarrollo (la sesión de prueba solo existe ahí)
- **Cuando** el usuario entra con «Entrar con sesión de prueba», o con Google
- **Entonces** la sesión de prueba se guarda con `test: true` y el resto de sus datos (token, usuario, vencimiento); la de Google no lleva `test: true`; al abrir la app de nuevo, la de prueba se sigue reconociendo como de prueba.

### CA-RF49-02 — Perfil (móvil y escritorio) con la sesión de prueba

- **Dado** una sesión de prueba y el Perfil abierto, en móvil o en escritorio
- **Cuando** el usuario mira la pantalla
- **Entonces** ve su nombre, y en «Inicio de sesión» dice «Sesión de prueba» (no «Google»); no hay nota «Tu nombre y foto vienen de tu cuenta de Google.», ni «Cerrar sesión» (tampoco en la barra lateral de escritorio) ni «Eliminar mi cuenta».

> Pendiente de decisión: la «Zona de peligro» con su nota («Eliminar tu cuenta borra para siempre…») no tiene botón con la sesión de prueba. El encargo no dice si el título y la nota se quedan o se van; la prueba no lo fija.

### CA-RF49-03 — La hoja «Más» con la sesión de prueba

- **Dado** una sesión de prueba, en móvil
- **Cuando** el usuario abre «Más»
- **Entonces** no hay «Cerrar sesión»; siguen «Ver perfil», las filas de las pantallas y el botón «Cerrar» de la hoja (D11).

### CA-RF49-04 — La barra lateral con la sesión de prueba

- **Dado** una sesión de prueba, en escritorio
- **Cuando** el usuario mira la barra lateral
- **Entonces** no hay «Cerrar sesión»; siguen las diez secciones, «Ver perfil» y los botones de ingreso y egreso.

### CA-RF49-05 — Con una sesión normal todo sigue igual

- **Dado** una sesión normal (de Google)
- **Cuando** el usuario abre el Perfil (móvil y escritorio), la hoja «Más» o mira la barra lateral
- **Entonces** el Perfil dice «Google», muestra la nota, «Cerrar sesión» y «Eliminar mi cuenta»; la hoja «Más» y la barra lateral ofrecen «Cerrar sesión». *(Protección: hoy se cumple.)*

### CA-RF49-06 — Todo sale en inglés con el dispositivo en inglés

- **Dado** una sesión de prueba y el dispositivo en inglés
- **Cuando** el usuario abre el Perfil (móvil y escritorio) o la hoja «Más»
- **Entonces** «Inicio de sesión» lleva «Test session» (D9), y no hay «Sign out», «Delete my account», la nota de Google en inglés ni «Sesión de prueba» en español.

## Navegación

### CA-RF49-07 — La pestaña de la vista actual no vuelve a abrirla

- **Dado** el usuario en Inicio, Movimientos o Reportes, en móvil
- **Cuando** toca la pestaña de esa misma vista («Inicio», «Movim.», «Reportes»)
- **Entonces** se queda en la misma ruta y la vista no se vuelve a abrir (no vuelve a pedir sus datos al backend).

### CA-RF49-08 — El enlace de la vista actual en la barra lateral no vuelve a abrirla

- **Dado** el usuario en Inicio, Movimientos, Reportes o Tarjetas, en escritorio
- **Cuando** toca el enlace de esa misma sección en la barra lateral
- **Entonces** se queda en la misma ruta y la vista no se vuelve a abrir.

### CA-RF49-09 — La fila de la vista actual en «Más» cierra la hoja y no navega

- **Dado** el usuario en una vista que se abre desde «Más» (por ejemplo «Mis tarjetas» o «Presupuesto»), en móvil
- **Cuando** abre «Más» y toca la fila de esa misma vista
- **Entonces** la hoja se cierra, se queda en la misma ruta y la vista no se vuelve a abrir. *(Protección: hoy se cumple.)*

### CA-RF49-10 — Tocar otra vista sí navega

- **Dado** el usuario en una vista
- **Cuando** toca la pestaña, el enlace lateral o la fila de «Más» de otra vista
- **Entonces** navega a ella (y la hoja de «Más» se cierra). *(Protección: hoy se cumple.)*

## Hojas

### CA-RF49-11 — El fondo cierra «+» y «Más»

- **Dado** la hoja «+» o la hoja «Más» abierta, en móvil
- **Cuando** el usuario toca el fondo (`sheet-backdrop`)
- **Entonces** la hoja se cierra, sin registrar nada ni navegar; tocar dentro de la hoja no la cierra.

### CA-RF49-12 — El fondo cierra las hojas de tarjetas

- **Dado** la hoja «Nueva tarjeta» (desde «Mis tarjetas») o «Editar tarjeta» (desde el detalle)
- **Cuando** el usuario toca el fondo
- **Entonces** la hoja se cierra sin guardar nada y la pantalla de atrás sigue como estaba.

### CA-RF49-13 — El fondo cierra la hoja de abono, salvo mientras guarda

- **Dado** la hoja «Pago de deuda» abierta
- **Cuando** el usuario toca el fondo
- **Entonces** la hoja se cierra sin guardar nada. Si el abono se está guardando (la respuesta no ha llegado), tocar el fondo **no** la cierra y, al llegar la respuesta, se ve «¡Listo!».

> Pendiente de decisión: con la confirmación «¡Listo!» a la vista, tocar el fondo no está definido (¿cierra como «Listo»?). No se prueba.

### CA-RF49-14 — El fondo cierra la hoja de categoría

- **Dado** la hoja «Nueva categoría» abierta
- **Cuando** el usuario toca el fondo (aunque ya haya escrito un nombre)
- **Entonces** la hoja se cierra sin guardar nada y la lista de categorías sigue ahí.

### CA-RF49-15 — El fondo cierra la hoja de edición de un movimiento (móvil)

- **Dado** la hoja «Editar movimiento» abierta en móvil (aunque ya haya cambiado un dato)
- **Cuando** el usuario toca el fondo
- **Entonces** la hoja se cierra sin guardar nada y el movimiento sigue como estaba.

### CA-RF49-16 — Los diálogos de confirmación no se cierran tocando fuera

- **Dado** un diálogo de confirmación (por ejemplo «¿Eliminar esta tarjeta?» o «¿Eliminar este movimiento?»)
- **Cuando** el usuario toca fuera de él
- **Entonces** no tiene fondo que lo cierre (no lleva `sheet-backdrop`): sigue abierto y no elimina nada. *(Protección: hoy se cumple.)*

### CA-RF49-17 — Las hojas entran con «fade»

- **Dado** cualquiera de esas hojas (`+`, «Más», «Nueva tarjeta», «Editar tarjeta», «Pago de deuda», «Nueva categoría», «Editar movimiento»)
- **Cuando** se abre
- **Entonces** su `Modal` usa `animationType="fade"`: el fondo no se desliza. (Cómo se ve la animación, a mano en el iPhone.)

## Abono

### CA-RF49-18 — Una fecha anterior al préstamo más antiguo no se guarda

- **Dado** la hoja «Pago de deuda» de una deuda (Papá: préstamos del 15 de agosto y del 20 de septiembre de 2026; Bancolombia: uno del 1 de octubre), con un monto escrito y una fecha anterior al préstamo **más antiguo de esa deuda**
- **Cuando** el usuario toca «Guardar abono»
- **Entonces** no se llama al backend, la hoja sigue abierta y sale «El abono no puede ser anterior al préstamo (sábado, 15 de agosto de 2026).» (con la fecha del préstamo más antiguo de **esa** deuda, en letras como la muestra la app, D8).

### CA-RF49-19 — El mismo día del préstamo, y después, sí se guarda

- **Dado** la misma hoja
- **Cuando** la fecha es el día del préstamo más antiguo (15 de agosto), o un día después aunque sea anterior al préstamo más reciente (16 de agosto)
- **Entonces** el abono se guarda con esa fecha y se ve «¡Listo!».

### CA-RF49-20 — Corregir la fecha quita el aviso; un abono de hoy sigue igual

- **Dado** el aviso de fecha anterior al préstamo
- **Cuando** el usuario elige otra fecha válida (por ejemplo «Hoy»)
- **Entonces** el aviso desaparece y el abono se guarda con esa fecha. Un abono de hoy sigue guardándose como antes. *(El segundo caso es protección.)*

## Confirmación «¡Listo!»

### CA-RF49-21 — La confirmación trae la marca de éxito

- **Dado** que el usuario guarda un movimiento, una compra con tarjeta, un préstamo, un avance en efectivo, un pago de tarjeta o un abono
- **Cuando** ve la confirmación «¡Listo!»
- **Entonces** hay una marca de éxito (`success-check`, decorativa: se busca con elementos ocultos incluidos); antes de guardar, en el resumen o el formulario, no está; si el guardado falla, tampoco.

## Teclado

### CA-RF49-22 — Tocar fuera del monto cierra el teclado

- **Dado** el primer paso del registro de un movimiento, en móvil
- **Cuando** el usuario toca fuera del monto (D10)
- **Entonces** se cierra el teclado (`Keyboard.dismiss`, una vez); el paso no cambia y lo escrito se conserva.

## Campos de texto

### CA-RF49-23 — Los campos de texto cortan con «…» y conservan su placeholder gris

- **Dado** un campo de texto de la app (el monto, un campo de hoja de formulario, la nota del registro, el buscador de categorías, el nombre de «Nueva categoría»; D12)
- **Cuando** se dibuja
- **Entonces** lleva `lineBreakModeIOS="tail"` y su placeholder conserva el gris #757B81.

## Pruebas

| Criterios | Archivo |
|---|---|
| CA-RF49-01 | `__tests__/session-test-flag.test.tsx` |
| CA-RF49-02 a 05 | `__tests__/test-session.test.tsx` |
| CA-RF49-06 | `__tests__/test-session-english.test.tsx` |
| CA-RF49-07 a 10 | `__tests__/same-view-navigation.test.tsx` |
| CA-RF49-11, 17 («+», «Más») | `__tests__/sheet-backdrop-navigation.test.tsx` |
| CA-RF49-12, 16, 17 (tarjetas) | `__tests__/sheet-backdrop-cards.test.tsx` |
| CA-RF49-13, 17 (abono) | `__tests__/sheet-backdrop-payment.test.tsx` |
| CA-RF49-14, 17 (categoría) | `__tests__/sheet-backdrop-categories.test.tsx` |
| CA-RF49-15, 16, 17 (movimiento) | `__tests__/sheet-backdrop-edit.test.tsx` |
| CA-RF49-18 a 20 | `__tests__/debt-payment-before-loan.test.tsx` |
| CA-RF49-21 | `success-check-loans`, `success-check-card-payment`, `success-check-purchase`, `register-keyboard-and-check` (`__tests__/*.test.tsx`) |
| CA-RF49-22 | `__tests__/register-keyboard-and-check.test.tsx` |
| CA-RF49-23 | `__tests__/ios-placeholder.test.tsx` |

Ayudas: `__tests__/helpers/sheets.ts` (fondo y animación de los `Modal`) y `__tests__/helpers/navigation.tsx` (opción `test`).

## No cubierto por pruebas

- Que el contenido suba sobre el teclado (Debe revisarse a mano en el iPhone).
- El dibujo de las animaciones (cómo entra y sale cada hoja y que el fondo no se deslice): a mano en el iPhone. Las pruebas solo comprueban `animationType`.
- Cómo se ve la marca de éxito (tamaño, color, contraste) y el placeholder gris en iOS.
- Que toda hoja y todo campo de texto de la app cumplan lo anterior: se prueba una muestra representativa, el resto se revisa en la revisión de la interfaz.
- Medidas de 44 px y foco visible del fondo y de los botones.
