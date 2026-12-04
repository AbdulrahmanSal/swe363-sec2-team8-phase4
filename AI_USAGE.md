# AI Usage Declaration

This file lists the AI tools used on this project and the files they affected, as required by the course AI Usage Guidelines. Full conversations are included in the AI Evidence zip submitted on Blackboard.

## Phase 1 – 3

_Fill in per the earlier submissions._

## Phase 4 – Front-End

| Member | AI tool | Used for | Files affected |
|---|---|---|---|
| Abdulrahman Maashi | Claude (claude.ai) | Planning the Phase 4 task split; generating the initial project setup (Vite + React config, folder structure, routing for all 23 screens, placeholder pages, top bar and sidebar layout, and the global stylesheet ported from the Figma reference with added mobile rules) and first drafts of the README and this file. T05–T07: mock data ported from the Phase 3 prototype, request/auth service functions, status rules, booking helpers, AuthContext and DataContext; logic verified with a Node test script and a browser check. Later: renamed data fields to the team schema used by Ibrahim's admin module, switched the shared stylesheet and app frame (top bar, side menu, breadcrumb bar, demo account switcher) to the KFUPM green theme ported from Ibrahim's preview, and wrote the AdminWorkspace connector (committed by Ibrahim with his admin pages); verified in Chromium at 1440 px and 390 px. S06–S11 screens (restaurant order, barber booking and reschedule, laundry request, My Requests, shared request detail for visitor and vendor, club events) and the club event rule; checked with Node logic tests and end-to-end browser flows across visitor, vendor and admin roles at 1440 px and 375 px | `package.json`, `vite.config.js`, `eslint.config.js`, `index.html`, `.gitignore`, `.env.example`, `public/favicon.svg`, `src/main.jsx`, `src/App.jsx`, `src/routes.jsx`, `src/layouts/AppLayout.jsx`, `src/components/layout/Topbar.jsx`, `src/components/layout/Sidebar.jsx`, `src/components/layout/navigation.js`, `src/components/common/PagePlaceholder.jsx`, `src/pages/**` (placeholders), `src/styles/index.css`, `README.md`, `AI_USAGE.md`, `src/data/mockData.js`, `src/data/requestService.js`, `src/data/authService.js`, `src/context/DataContext.jsx`, `src/context/AuthContext.jsx`, `src/utils/requestStatus.js`, `src/utils/booking.js`, `src/utils/format.js`, `src/utils/validation.js`, `src/styles/layout.css`, `src/components/common/Icon.jsx`, `src/components/layout/DemoControls.jsx`, `src/pages/visitor/*`, `src/data/clubService.js` |
| Mohammed Shublaq | ChatGPT (Codex) | Reviewed Phase 4 requirements; implemented T09 shared components, T08 app navigation and route protection, S01–S05 screens, README updates, Netlify configuration and feed boundary checks. Verified with ESLint, production build and DOM interaction checks; real-browser visual checks remain for the team. Full conversation and generated artifacts must be included in the Phase 4 evidence ZIP. Resubmission work on 16 November 2026: reviewed the integrated main branch, fixed admin lint issues while preserving JSX test rendering, strengthened request-service validation, and added combined-app and request workflow regression tests. This work is part of the same full ChatGPT conversation and a new resubmission artifact. | `src/components/common/`, `src/components/layout/`, `src/hooks/`, `src/layouts/AppLayout.jsx`, `src/pages/ComponentsDemo.jsx`, `src/pages/public/`, `src/utils/publicContent.js`, `src/main.jsx`, `src/App.jsx`, `src/routes.jsx`, `scripts/verify-public-content.mjs`, `public/_redirects`, `netlify.toml`, `README.md`, `AI_USAGE.md`, `src/data/requestService.js`, `src/pages/admin/AdminDashboard.jsx`, `tests/admin.test.jsx`, `tests/integration.test.jsx`, `tests/request-workflows.test.js`, `docs/RESUBMISSION_CHECKLIST.md` |
| Khaled Alanazi | _Tool name, or "No AI tools used"_ | | |
| Ibrahim Alrashaid | ChatGPT / Codex | Read the task distribution; implemented the six React admin pages (S17, S18, S20–S23), the admin adapter, UI components, validators, KFUPM green styles, tests, mobile design references and handoff documentation; troubleshooting, testing and formatting were also AI-assisted. The earlier desktop Figma-reference SVG exports and their fixes were AI-assisted too. | `src/pages/admin/*` (S17, S18, S20–S23), `src/features/admin/*`, `src/demo/*`, `tests/*`, `design/mobile/*`, `design/FIGMA_HANDOFF.md`, `docs/*` |

> Each member adds their own row. AI coding assistants (GitHub Copilot, Cursor, Claude Code, etc.), including autocomplete suggestions, must be declared. Every member must be able to explain the code they committed.

## Phase 5 – Back-End

| Member | AI tool | Used for | Files affected |
|---|---|---|---|
| Abdulrahman Maashi | Claude (claude.ai) | Back-end foundation in `server/`: Express app setup, MongoDB connection and env config, Mongoose models for all Phase 4 collections, register/login with bcrypt and JWT plus role checks, validation and error-handling middleware, the seed script from the Phase 4 demo data, the requests API (orders, barber bookings, laundry, status changes, rescheduling) reusing `src/utils/requestStatus.js` and `src/utils/booking.js`, unit and API tests, and the README back-end setup and API documentation. The database connection string and JWT secret were never shared with the AI tool. | `server/**`, `README.md` (Back-end API section), `eslint.config.js`, `vite.config.js`, `AI_USAGE.md` |
| Mohammed Shublaq | _Tool name, or "No AI tools used"_ | | |
| Khaled Alanazi | _Tool name, or "No AI tools used"_ | | |
| Ibrahim Alrashaid | _Tool name, or "No AI tools used"_ | | |

> Each member fills in their own row. Never paste database connection strings, API keys or `.env` content into AI tools or into the conversation logs; redact them as `[REDACTED]`.
