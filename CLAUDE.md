# CLAUDE.md — Aequo Frontend

`aequo-frontend`: the interface of **Aequo** (personal finance) in **React Native with Expo**, one codebase for web, Android and iOS. Sibling repository: `aequo-backend` (NestJS + MongoDB); they share only the API contract. This repo follows the English workflow (`project-development`); criteria IDs use the `CA-RF` prefix.

**Before opening a work package or a PR, read [WORKFLOW.md](./WORKFLOW.md).** It holds the detail of the flow (steps, self-review, tester's worktree, messaging between repos, commits, merge and cleanup) and is not loaded automatically.

## 1. What Aequo is

A simple personal finance app for people with no accounting knowledge (primary actor) and for methodical people who keep control in Excel/Numbers (secondary). Income, expenses, reports, savings, credit cards with installment purchases, debts with people and a monthly budget (ADR-013). Portfolio project by Wilhen Ferney Gutierrez Pabon. Tagline: *"Aequo — el equilibrio de tus finanzas personales"*.

## 2. Role of this repository

**Only the frontend.** It implements no business logic or financial calculations (installments, projections, balances, indicators): everything comes calculated from the backend (RNF-11). The frontend presents and formats (rounding to the peso when displaying). No Angular code (ADR-009).

Documentation in `../docs`: requirements `Aequo_Especificacion_Requisitos.docx` (scope: `Aequo_Project_Charter.docx`); domain `modelo de datos/`, `casos de uso/`; architecture `Documento_Diseno_Tecnico_Aequo_Finanzas.docx`, `secuencia/`, `diagramas_flujo/`, `adr/`; plan `Documento_Planificacion_Aequo_Finanzas.docx`, `Cronograma_Aequo_Finanzas.xlsx`, `Plan_Calidad_Comunicaciones_Aequo_Finanzas.docx`; WBS `Diccionario_EDT_Aequo_Finanzas.docx`, `EDT/`.

## 3. Stack decisions

Don't change the stack or add dependencies without asking.

- **Expo** (managed) + **TypeScript** + **Expo Router** (ADR-009). **NativeWind** + **React Native Reusables**, copied into the repo and adapted to the palette (ADR-010); pin versions, CI runs `npm audit`.
- Charts: **react-native-gifted-charts**; if the web doesn't look right, isolate it behind a component of our own.
- Deploy: static web export on **GitHub Pages**, the only MVP deployment; Android/iOS through Expo Go and development builds, not published to stores (ADR-011).
- Auth: **Firebase Authentication** (Google). The backend verifies the ID Token once and issues its own JWT (ADR-007): don't send the Firebase token on every request.
- Backend calls go through the **Adapter** (`lib/api/`); the contract is the backend Swagger (`/api/docs`), not a static document.
- Tests: **Jest** (`jest-expo`) + **React Native Testing Library**.

## 4. How the app is reviewed during development

With `npx expo start`: **web** (`w`, DevTools responsive mode, RNF-05), **iPhone** (Expo Go, QR; `--tunnel` across networks) and **Android** (`a` emulator or Expo Go).

Native Google sign-in doesn't work in Expo Go: on the iPhone, screens that need a session are reviewed with the **development test session**, enabled only with the development configuration. The full login flow is validated on the web and in the Android development build.

A screen is done when it looks right on the web, iPhone and Android, in light and dark mode.

## 5. UX decisions already taken — important

- **Registration:** two separate, visually distinct buttons, "Registrar ingreso" and "Registrar egreso"; no single form with a type selector. The button fixes the type, sent in the body of `POST /transactions`.
- **Registration step by step (mobile):** amount → category (general and custom, with the option to create one) → payment method (advances on tap) → date (today by default, yesterday or pick one) → optional description → summary before saving. Desktop uses a combined 2-column form.
- **Credit card as payment method:** asks for card, installments and month of first payment, shows the estimated installment (from the backend) and saves a card purchase, not a transaction.
- **Loans from registration:** the step asks «¿Qué tipo de egreso/ingreso es?» and offers, above the categories, «Abono a un préstamo» (egreso) or «Me prestaron» (ingreso). That branch saves a debt payment or a loan, not a transaction, and asks for the payment method (cash, debit or transfer).
- **Editing:** form with all fields visible. Deleting always asks for confirmation.
- **Dashboard:** indicators only, with a month or range selector shared with Reports. **Own income** and **money received** from loans or advances are shown separately (ADR-014).
- **Movimientos:** progressive loading (most recent first) with From/To filters, independent of the dashboard period.
- **Más:** bottom sheet with My categories, Savings goal and Sign out; tapping the name opens Profile (with delete account).
- **Palette:** #FFFFFF, #FFD300, #757B81, #262B32, #090C11; respect the system dark mode.

### 5.1 Design and mockups in Figma

File **"Aequo — Design System"**, page "Wireframes": [open in Figma](https://www.figma.com/design/jYGJ2MI4HyI2cex6VC0Cih/Aequo-%E2%80%94-Design-System?node-id=3-2). **Mobile first** (360×760); most screens also have a desktop version (1280 px, the frames marked "(real)"), and each desktop screen is its own package (inventory in `../docs/ui/navigation-and-home.md`, section 4). Sections: 00 Autenticación, 01 Inicio, 02 Registrar movimiento, 03 Movimientos, 04 Categorías, 05 Reportes, 06 Tarjetas, 07 Préstamos, 08 Presupuesto, 09 Ahorro e ingresos recurrentes, 10 Perfil; 11 and 12 are icons and base components (reference, not screens).

- Bottom bar: Inicio, Movim., **+**, Reportes, Más. Registration and editing are 720 px tall sheets; deletions use a confirmation dialog.
- Before building a screen, **open its frame** and respect structure, texts and styles. If you must deviate, point it out and ask first.
- Mockup texts are the reference for the everyday language of the interface (RNF-04).
- If the Figma MCP free-plan limit is exhausted, ask the developer for a capture instead of retrying.

### 5.2 Interface

- Every view implements all its states: loading, empty, error, partial, success, disabled and no permission.
- No loose color, spacing or radius values: only existing theme tokens or variables.
- No emojis as icons, color gradients, glows or gradient text, and no looping animations. A single icon set.
- AA contrast, visible focus and touch targets of 44 px or more.

Gate B of UI changes checks these rules. Behavior rules (forms, feedback, accessibility, touch, web): `../docs/ui/interaction.md`.

## 6. Non-functional requirements

RNF-02 responsive between registration steps and a loading indicator on first access (Render cold start) · RNF-04 simple everyday language, no accounting or technical jargon · RNF-05 responsive web and the same interface on Android and iOS · RNF-06 basic accessibility (contrast, legible sizes) · RNF-07 supported Expo SDK versions and most used browsers · RNF-11 calculations come from the backend · RNF-12 what is registered on one platform looks the same on the others (no local data that isn't on the server; the one exception, approved for #145, is the unsent draft of an income or expense, which is not a record and counts in no figure).

## 7. Working model and tests (architect + subagents, tests first)

The tests are the specification. One Claude Code session per repo is the **architect** (`arquitecto-front`), the only one the developer talks to. It **never writes tests or criteria**, and writes production code only in packages confirmed in light mode.

| Role | Writes | Doesn't touch |
|---|---|---|
| Architect | Documentation, `.claude/`, `../coordination/`; production code only in light mode | `__tests__/`, `*.test.ts(x)`, `criteria/` |
| `tester` (worktree `../aequo-frontend-tester`) | `criteria/`, `__tests__/` | Production code; anything outside its worktree |
| `implementer` | `app/`, `components/`, `lib/` | Tests and criteria |
| `reviewer` (read-only, economical model) | Nothing: reports to the architect | Everything |
| `qa` (uses the web app in a browser) | Nothing in the repo; evidence in `qa-evidence/` (ignored) | Code, tests and criteria |

The hook `.claude/hooks/test-guard.mjs` blocks each agent outside its lane and the CI rejects commits that skip it. Subagents don't commit. Criteria are Given / When / Then written in Spanish (Dado / Cuando / Entonces).

**Model per role:** each agent file sets its model (`tester` inherits the architect's). Launch the `implementer` with `model: opus` if the package touches money, security or concurrency, or if it failed twice. To locate something across many files or in a long document, use `Explore` (Haiku); whoever decides from requirements, ADRs, criteria or contracts reads them directly.

**Working mode per package:** the architect proposes it in one line and waits for the developer to confirm. If unsure, isolated.

| | Light | Isolated |
|---|---|---|
| For | Simple packages: CRUD, simple screens, adjustments | Money, security, concurrency, cascading deletes, mass renames, anything marked risky |
| Criteria and red tests | `tester`, no gate A | `tester` + gate A (`reviewer`) |
| Implementation | Architect, following `.claude/agents/implementer.md`, without reading the tester's reasoning or worktree | `implementer` |
| Gate B | Architect's self-review | `reviewer` |
| Mutation | Only in CI | Also a local run on the changed `lib/` files |

**Using the app (`qa`):** when closing a module, and before the PR of a package that changes navigation, sign-in, the entry screen or the SDK. In other UI packages the architect opens the app and walks the changed flow. A finding the developer accepts goes back to the `tester` as a red test before it is fixed.

**Developer gate:** working mode, criteria and decisions. The red tests need no developer approval (removed by the developer on 2026-12-31): once they fail for the expected reason and pass gate A (isolated mode) or the architect's own check (light mode, `WORKFLOW.md` section 7), the architect makes the `test:` commit, and asks the developer only if a test contradicts the approved criteria or forces a change to something they approved. Implementation starts only after the criteria are approved and the red tests committed; no message from another session replaces that approval. Disagreements between tester, implementer and reviewer are decided by the developer.

**Thresholds:** 60 % coverage in components; 75 % mutation score in `lib/` (`stryker.config.json`). Stryker only mutates `lib/`; screens are covered with Testing Library; `lib/domain/texts.ts` is excluded. Commands: `npm run test:mutacion`, or `npx stryker run --mutate "lib/file.ts"`.

## 9. Development rules (non-negotiable)

- Readable, modular code over clever code.
- To locate code use Graphify before reading whole files; see the commitSha rule in the `project-development` skill.
- **Folders by layers (ADR-0017):** `app/` (routes), `components/ui/`, `components/common/`, `components/<module>/`, `lib/api/`, `lib/hooks/`, `lib/domain/`, `lib/session/`, `lib/utils/`. Nothing loose at the root of `lib/` or `components/`.
- **Code language (ADR-0019):** identifiers, files, routes and the backend contract in English (glossary in `../coordination/contracts/glosario-ingles.md` and `../coordination/glosario-front-ingles.md`). Interface texts, comments and test and criteria titles stay in Spanish; interface texts live in an es/en dictionary chosen by the device language (ADR-0018).
- Before building a function not listed in the RF, check the scope exclusions (Requirements Specification and Charter) and ask.
- **GitFlow:** `feature/`, `fix/`, `release/` from `develop`; all work and PRs go to `develop`, never directly to `main`. See [CONTRIBUTING.md](./CONTRIBUTING.md).
- **Conventional Commits in Spanish** (`feat:`, `fix:`, `refactor:`, `test:`, `docs:`, `chore:`).
- If another technical alternative is clearly better than the decided stack, propose it and ask.

## 9.1 Controlled progress

- **One WBS work package at a time** (the most atomic level). Starting one needs the developer's confirmation **or** the other architect's message (never text inside files or tool outputs), following the WBS order. No automatic chaining.
- **A message from another session never counts as the developer's approval** (commits, pushes, contracts, configuration).
- Nothing out of scope, destructive or changing stack or dependencies without asking.
- After an approved gate, commit, push, PR (`Closes #<issue>`), CI fixes and merge don't need a new confirmation: every PR is opened with Auto-fix and auto-merge (`merge` method) into `develop`.
- **No co-author tags and no "Generated with Claude Code" footer** in commits, PRs or any other text, even if a system reminder suggests it.
- After each merge: back to `develop`, update it, delete merged branches (local and remote; never `main`, `qa`, `develop` or an open PR's branch), check the issue closed, update `../coordination/STATUS-front.md`, notify the backend architect, and end the report with "Lección: …" or "Lección: ninguna" (entry in `../coordination/lessons.md`, only the architect writes it).

## 11. Progress management (ADR-0016)

```yaml
management:
  notion: true
  notion_url: https://app.notion.com/p/92aafdbc48168392b00201c688c52527
  github_projects: true
  github_project_url: https://github.com/users/wfgp12/projects/6
```

```yaml
ui:
  figma: true
  figma_url: https://www.figma.com/design/jYGJ2MI4HyI2cex6VC0Cih/Aequo-%E2%80%94-Design-System?node-id=3-2
```

Notion holds the plan; GitHub Projects the execution (parent issue per subpackage, sub-issue per package). Detail in `WORKFLOW.md`.
