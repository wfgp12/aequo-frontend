# Criterios de aceptación — Escritorio de Perfil (dos columnas) · issue #120

Estado: Aprobado (2026-12-23, por delegación del desarrollador en el arquitecto). Paquete #120, modo ligero.

Cumple RNF-05 (la misma interfaz en web de escritorio, Android e iOS) y RNF-04 (lenguaje cotidiano). Diseño: Figma «Aequo — Design System», marcos «Perfil — Escritorio (real, 2 columnas)» (140:424) y «Perfil — Modal: confirmar eliminar cuenta» (163:478); capturas en `docs/ui/figma/profile-desktop-140-424.jpg` y `profile-desktop-modal-163-478.jpg`.

**Numeración:** serie CA-RNF05, desde el 119 (107 a 118: Ahorro); 127 y 128 agregados en #129.

Hoy «Perfil» es una columna de móvil: la foto o la inicial, el nombre, el correo, la ficha «Inicio de sesión: Google» con su nota, «Cerrar sesión» y la zona de peligro con «Eliminar mi cuenta», que abre un diálogo modal. El contenido y el comportamiento (criterios de perfil y de eliminar cuenta de `01-*`) **no cambian**: aquí solo se dice dónde se ve cada cosa en escritorio y qué se agrega.

## Decisiones (tomadas por el arquitecto, por delegación, el 2026-12-23)

- **D1 — Decidido.** Escritorio = ancho de 768 px o más. En móvil el perfil queda como hoy (pruebas de no regresión).
- **D2 — Decidido.** Título «Perfil» en la cabecera y dos columnas. Izquierda: la foto (o la inicial), el nombre, el correo, la ficha «Inicio de sesión: Google» y la nota «Tu nombre y foto vienen de tu cuenta de Google.». Además, **solo si** la respuesta de `GET /users/me` trae `memberSince` (fecha ISO UTC de alta) y `transactionCount` (entero mayor o igual que 0, sin compras de tarjeta); el backend los entrega desde su issue #108, contrato `coordination/contracts/deuda-tarjetas.md`, sección 3. **CAMBIA con #129:** antes se pedía `createdAt`, que el backend nunca entrega, y por eso las fichas no salían; el dato viejo `createdAt` ya no cuenta, dos fichas más: «Miembro desde» con el mes y el año («Septiembre 2026») y «Movimientos registrados» con el número. Si falta alguno de los dos campos, ninguna de las dos fichas aparece. Con 0 movimientos se muestra el 0.
- **D3 — Decidido.** Derecha: la tarjeta «Seguridad social» con su texto de introducción («Configura tus descuentos de ley para ver tu ingreso neto.») y un botón que navega a `/contributions`. Texto nuevo (único): el botón «Configurar».
- **D4 — Decidido.** Derecha: la tarjeta «Zona de peligro» con su nota, «Cerrar sesión» (cierra la sesión, como hoy) y «Eliminar mi cuenta».
- **D5 — Decidido.** «Eliminar mi cuenta» abre el diálogo de hoy como ventana modal, con los mismos textos, la palabra ELIMINAR y los estados de eliminando y de error: no cambia.
- **D6 — Decidido.** Estados en escritorio: cargando (el indicador de hoy) y error de carga con «Reintentar», igual que en móvil.
- **D7 — Decidido (fuera de alcance).** El formulario de seguridad social dentro del perfil, cambios al flujo de eliminar cuenta y los textos existentes. Tampoco se prueban medidas ni colores.

## Escritorio

### CA-RNF05-119 — Se ven los datos de la cuenta, la seguridad social y la zona de peligro, sin ventana modal

- **Dado** una sesión activa, en escritorio (1280 px), con el perfil de «Ana Prueba» que trae `memberSince` de septiembre de 2026 y `transactionCount` 128 (**CAMBIA con #129:** antes `createdAt`)
- **Cuando** el usuario abre «Perfil»
- **Entonces** ve, en este orden, el título «Perfil» (una sola vez); el nombre «Ana Prueba», el correo, «Inicio de sesión» con «Google», «Miembro desde» con «Septiembre 2026», «Movimientos registrados» con «128» y la nota de la cuenta de Google; la tarjeta «Seguridad social» con su introducción y «Configurar»; y la tarjeta «Zona de peligro» con su nota, «Cerrar sesión» y «Eliminar mi cuenta».
- **Y** sin foto ve la inicial «A»; con foto ve la foto y no la inicial; no hay ninguna ventana modal.

### CA-RNF05-120 — «Miembro desde» y «Movimientos registrados» solo salen si el backend los entrega

- **Dado** el perfil en escritorio
- **Cuando** la respuesta no trae esos datos (`memberSince` y `transactionCount`), o trae solo uno de los dos (**CAMBIA con #129:** antes `createdAt`)
- **Entonces** no se ve ninguna de las dos fichas y el resto de la pantalla se ve igual.
- **Y** si trae ambos y los movimientos son 0, ve «Movimientos registrados» con «0».

### CA-RNF05-121 — «Configurar» abre la seguridad social

- **Dado** la tarjeta «Seguridad social» en escritorio
- **Cuando** el usuario toca «Configurar»
- **Entonces** se navega una sola vez a `/contributions`.

### CA-RNF05-122 — «Cerrar sesión» cierra la sesión

- **Dado** la zona de peligro en escritorio
- **Cuando** el usuario toca «Cerrar sesión»
- **Entonces** se cierra la sesión una sola vez, no se elimina nada y no se abre ninguna ventana modal.

### CA-RNF05-123 — Eliminar la cuenta sigue igual: diálogo modal, palabra ELIMINAR y avisos

- **Dado** el perfil en escritorio
- **Cuando** el usuario toca «Eliminar mi cuenta»
- **Entonces** se abre el diálogo «¿Eliminar tu cuenta?» como ventana modal, con el campo «Escribe ELIMINAR para confirmar»; no se eliminó nada, y «Cancelar» lo cierra sin eliminar ni cerrar la sesión.
- **Y** al escribir ELIMINAR y tocar «Eliminar cuenta» se elimina la cuenta una vez y después se cierra la sesión.
- **Y** si la eliminación falla, ve «No pudimos eliminar tu cuenta…», el diálogo sigue abierto y no se cierra la sesión.

### CA-RNF05-124 — Los estados de carga y de error se ven también en escritorio

- **Dado** el perfil en escritorio
- **Cuando** los datos están cargando, o la consulta falla
- **Entonces** ve, respectivamente, el título con «Cargando tu perfil» (sin las tarjetas), o el aviso del fallo con «Reintentar», que vuelve a pedir el perfil y muestra los datos y las tarjetas.

### CA-RNF05-127 — El dato viejo `createdAt` no cuenta

> Agregado en #129 (sin comportamiento nuevo: es la consecuencia de D2).

- **Dado** el perfil en escritorio con `createdAt` y `transactionCount`, pero sin `memberSince`
- **Cuando** el usuario lo abre
- **Entonces** no se ve ninguna de las dos fichas.

### CA-RNF05-128 — Una fecha de alta que no se puede leer no muestra las fichas

> Agregado en #129 (hoy el código ya lo hace; se deja por escrito).

- **Dado** el perfil en escritorio con `memberSince` que no es una fecha y `transactionCount` 128
- **Cuando** el usuario lo abre
- **Entonces** no se ve ninguna de las dos fichas y el resto de la pantalla se ve igual.

## Móvil: no cambia

### CA-RNF05-125 — En móvil el perfil es la columna de hoy

- **Dado** el perfil en móvil (360 px), aunque la respuesta traiga fecha de alta y movimientos
- **Cuando** el usuario lo abre
- **Entonces** ve el título, el nombre, el correo, «Inicio de sesión» con «Google», la nota, «Cerrar sesión», «Zona de peligro» y «Eliminar mi cuenta», en ese orden, y no ve «Seguridad social», «Configurar», «Miembro desde» ni «Movimientos registrados».

### CA-RNF05-126 — En móvil el diálogo de eliminar sigue siendo modal

- **Dado** el perfil en móvil
- **Cuando** el usuario toca «Eliminar mi cuenta»
- **Entonces** se abre el diálogo como ventana modal.

## Fuera de alcance de estas pruebas (los revisa la puerta B)

Las medidas (dos columnas, fichas en una fila), el fondo gris y los colores de los paneles, la franja roja de la zona de peligro, y lo dicho en D7. El Figma muestra en «Seguridad social» un interruptor «Descontar automáticamente» y «Cerrar sesión» como enlace: no se piden (D3 y D4).

> Pendiente de decisión: el Figma de escritorio tiene en «Seguridad social» un interruptor «Descontar automáticamente» que hoy no existe en la app; D3 lo reemplaza por el botón «Configurar». No se prueba.
