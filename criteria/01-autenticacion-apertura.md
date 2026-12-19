# Criterios de aceptación — 1. Autenticación: qué pantalla abre la app

Estado: Aprobado (2026-12-18). Corrige el issue #93 (modo propuesto: ligero). Alcance fijado por el desarrollador el 2026-12-18: no se reordena la ruta de pruebas, se elimina.

Cubre RF-01 (inicio de sesión con Google). No repite lo ya cubierto en `__tests__/integration-login.test.tsx` y `__tests__/session-guard.test.tsx` (flujo de login con el layout real, pero solo con las rutas `index`, `login` y `profile`, así que no ven las demás rutas que declara el layout).

En desarrollo la app se comporta igual que en producción. La única diferencia de desarrollo es el botón «Entrar con sesión de prueba» del login (paquete 1.1.4), que no cambia.

> Sustituye a CA-RF17-11, CA-RF17-12 y CA-RF17-13 de `03-graficas.md` (pantalla de revisión `dev-charts`, solo desarrollo), que dejan de aplicar porque esa pantalla se elimina.

---

## RF-01 — Abrir la app

### CA-RF01-01 — Sin sesión, al abrir la app se ve el login, con o sin modo desarrollo

- **Dado** que no hay sesión iniciada, con el modo desarrollo activo y también sin él
- **Cuando** el usuario abre la app en «/»
- **Entonces** ve el login («Continuar con Google»), desde donde inicia sesión o se registra, y no ve ninguna pantalla de pruebas.

### CA-RF01-02 — Con sesión activa, al abrir la app se ve el Inicio, con o sin modo desarrollo

- **Dado** una sesión activa, con el modo desarrollo activo y también sin él
- **Cuando** el usuario abre la app en «/»
- **Entonces** ve el Inicio («Hola, <nombre>») y no el login ni ninguna pantalla de pruebas.

### CA-RF01-03 — No existe ninguna ruta solo de desarrollo

- **Dado** que no hay sesión iniciada, con el modo desarrollo activo y también sin él
- **Cuando** el usuario intenta abrir `/dev-charts`
- **Entonces** ve la pantalla de ruta inexistente («Esta pantalla no existe.» con el enlace «Volver al inicio»), igual que con cualquier otra ruta desconocida, y no ve «Gráficas de prueba».
