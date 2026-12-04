# Kuha — Online Document Appointment & QR Kiosk System

> **Zero-queue university registrar document claiming** powered by single-use QR Claim Tickets, 6-digit PIN two-factor verification, burn-on-print anti-fraud, crypto-agile archival security, and zero-downtime failover.

**Live Deployment:** [https://kuha-beta.vercel.app/](https://kuha-beta.vercel.app/)

<p align="left">
  <img src="https://img.shields.io/badge/Vite-6.2-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite" />
  <img src="https://img.shields.io/badge/React-19_JSX-149ECA?style=flat-square&logo=react&logoColor=white" alt="React" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-4.0-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/React_Router-7.2-CA4245?style=flat-square&logo=reactrouter&logoColor=white" alt="React Router" />
  <img src="https://img.shields.io/badge/Supabase-Postgres_%2B_Realtime-3ECF8E?style=flat-square&logo=supabase&logoColor=white" alt="Supabase" />
  <img src="https://img.shields.io/badge/PWA-Workbox-5A0FC8?style=flat-square&logo=pwa&logoColor=white" alt="PWA" />
  <img src="https://img.shields.io/badge/Vitest-10%2F10_Passing-6E9F18?style=flat-square&logo=vitest&logoColor=white" alt="Vitest" />
  <img src="https://img.shields.io/badge/Oxlint-0_Errors-0F172A?style=flat-square" alt="Oxlint" />
  <img src="https://img.shields.io/badge/Vercel-Deployed-000000?style=flat-square&logo=vercel&logoColor=white" alt="Vercel" />
</p>

---

## System Architecture

![Kuha System Architecture](docs/diagrams/architecture.svg)

---

## Ticket Lifecycle & 2-Station Anti-Fraud Flow

![Kuha Ticket State Machine](docs/diagrams/ticket-lifecycle.svg)

---

## Tech Stack

![Kuha Technology Stack](docs/diagrams/tech-stack.svg)

| Layer | Technology | Role in Kuha |
| :--- | :--- | :--- |
| **Frontend** | Vite 6 + React 19 (JSX) + React Router 7 | Fast SPA routing, `AuthContext`, `Role.jsx` route guards, global fixed `SidebarLayout` |
| **Styling** | Tailwind CSS 4 | Minimal plain UI, responsive mobile PWA (`h-dvh`, safe-area insets), `@media print` official sheet |
| **PWA** | `vite-plugin-pwa` (Workbox) | Standalone installable `/student` app with offline precached Ticket Wallet |
| **QR Hardware** | `qrcode.react` + `jsQR` (`getUserMedia`) | Deployment URL QR generation (`kuha-beta.vercel.app/kiosk?ticket=...`), PNG export, full-screen mirrored webcam scanner |
| **Database & Sync** | Supabase (PostgreSQL + RLS + Realtime) | Persistent `users`, `tickets`, `walkin_queue`, and `audit_logs` synced live via `postgres_changes` |
| **Cryptography** | Native Web Crypto API | `AES-256-GCM` + `RSA-OAEP-2048` hybrid archive envelope + `SHA-256` integrity hash (swappable for `ML-KEM-768 / Kyber`) |
| **Resilience** | `failoverClient.js` (`1500ms` timeout) | Automatic Primary (`:4001`) → Backup (`:4002`) rerouting with live crash simulation toggle |
| **Quality & Hosting** | Vitest 3 + Oxlint + Vercel | 10 unit tests, zero-warning static analysis, SPA rewrites via `vercel.json` |

---

## Complete Functionality Audit

All features below have been audited against the live codebase (`28` source files + `supabase/schema.sql`) and verified via automated tests, linting, and production PWA builds.

### 1. Authentication & Role Routing (`/`)
- **Auto-Detect Direct Login** (`src/pages/LoginPage.jsx`, `src/context/AuthContext.jsx`): Authenticates directly against Supabase `public.users` and automatically routes users to `/student` or `/registrar` based on their database role.
- **USPF Email Enforcement:** Enforces `@uspf.edu.ph` for Student accounts across 3 layers: Login UI inline validation, `AuthContext` guard, and PostgreSQL `CHECK` constraint (`users_student_email_domain_chk`).
- **Password Visibility Toggle:** Built-in show/hide eye toggle on the password input.
- **Public Kiosk Quick-Access:** Direct **Open Express Kiosk Terminal** card on `/` allowing unauthenticated public access to `/kiosk`.
- **Route Guards (`src/components/Role.jsx`):** Protects `/student` and `/registrar/*` by role while keeping `/kiosk` publicly accessible.

### 2. Student Portal PWA (`/student`)
- **Responsive Shell:** Full-width fixed desktop sidebar (`SidebarLayout.jsx`) + native mobile-first PWA bottom navigation (`h-dvh` + `env(safe-area-inset-bottom)`).
- **Featured Current Ticket & Stats Row:** High-contrast dark solid card for the most recent active ticket alongside live `Active`, `Claimed`, and `Locked / Exp` counters scoped per signed-in `student_id`.
- **Document Request & Validations:** Supports TOR (`₱350`), Good Moral (`₱120`), Certificate of Enrollment (`₱100`), and Certified True Copy of Diploma (`₱500`), quantity bounds (`1–5`), duplicate active document warning, Self-Claim vs. Representative Claim (inline alphabetic name validation + required Digital Authorization Consent), and simulated GCash/Maya/Card instant checkout.
- **QR Ticket Wallet Tools:** Generates live `https://kuha-beta.vercel.app/kiosk?ticket=...` QR codes with **Full-Screen High-Contrast Expand**, **Download PNG (`640×820`)**, and **Copy Ticket** actions.

### 3. Public 2-Station Express Kiosk (`/kiosk`)
- **Kiosk Hardware Terminal Frame:** Realistic dark-bezel kiosk viewport with live clock, Primary/Backup node status indicator, and Printer Tray A status.
- **Station 1 — Express Appointment Kiosk:**
  - **Full-Screen Mirrored Camera Scanner (`QrCameraScanner.jsx`):** `getUserMedia` + `jsQR` (`attemptBoth`) parsing deployment URLs (`?ticket=...`), JSON payloads, and plain Ticket IDs, plus auto-open when visiting `/kiosk?ticket=...` directly.
  - **6-Digit PIN Touchscreen Modal:** Tactile numpad with 3-attempt lockout (`LOCKED` → Station 2 redirect).
  - **Simulated Kiosk Printing + Burn-on-Print:** 4-stage animated print progress (`0% → 100%`), inline Official Document Preview, optional `window.print()` sheet (`PrintableDocument.jsx`), and permanent QR burn (`CLAIMED` / `CLAIMED_BY_REP`).
- **Station 2 — Walk-In Queue Generator:** One-tap **Get Walk-in Queue Number** (`WLK-XXX`) synced in real time to Supabase and the Registrar Dashboard.

### 4. Registrar Operations Suite (`/registrar/*`)
Separated into 6 dedicated pages inside the fixed `SidebarLayout`:
- `/registrar` (`OverviewPage.jsx`) — Live KPI summary, module launcher, and recent system activity.
- `/registrar/station-1` (`Station1FeedPage.jsx`) — Searchable Express Kiosk print feed (`Self-Claim` vs `By Rep`).
- `/registrar/station-2` (`Station2QueuePage.jsx`) — Walk-in counter (`Now Serving` solid card, `Call Next`, `Mark Service Completed`, waiting & completed lists).
- `/registrar/locked` (`LockedTicketsPage.jsx`) — Security Override Desk to verify physical ID and `Unlock & Reset PIN` (`LOCKED → ACTIVE`).
- `/registrar/audit` (`AuditLogsPage.jsx`) — Full-page searchable, filterable immutable audit log (`REQUEST_CREATED`, `PIN_FAILED`, `TICKET_LOCKED`, `DOCUMENT_PRINTED`, `CLAIMED_BY_REP`, `TICKET_UNLOCKED`, `WALKIN_ISSUED`, `NODE_FAILOVER`).
- `/registrar/health` (`SystemHealthPage.jsx`) — Distributed Failover Controller (**Simulate Primary Crash** toggle) + interactive **Web Crypto Archive Test** (`AES-256-GCM` + `RSA-OAEP-2048` + `SHA-256`).

---

## Project Structure

```text
├── docs/diagrams/
│   ├── architecture.svg          # Editorial system architecture diagram
│   ├── ticket-lifecycle.svg      # 2-Station ticket state machine diagram
│   └── tech-stack.svg            # Tech stack diagram with vector logos
├── supabase/
│   └── schema.sql                # Single idempotent SQL setup (tables, RLS, Realtime, users seed)
├── src/
│   ├── components/
│   │   ├── PrintableDocument.jsx # @media print official registrar document
│   │   ├── QrCameraScanner.jsx   # Full-screen mirrored jsQR webcam scanner
│   │   ├── Role.jsx              # Role-based route guard
│   │   ├── SidebarLayout.jsx     # Global fixed-height sidebar + scrollable <main>
│   │   └── soft/SoftUI.jsx       # Minimal UI primitives & status badges
│   ├── config/constants.js       # ROLES, ROLE_HOME, DOCUMENT_CATALOG, @uspf.edu.ph validator
│   ├── context/
│   │   ├── AuthContext.jsx       # Supabase auto-detect auth session
│   │   └── SystemContext.jsx     # Supabase Realtime + Failover mutation orchestration
│   ├── pages/
│   │   ├── LoginPage.jsx         # Direct login + Public Kiosk quick-access
│   │   ├── StudentPortal.jsx     # Mobile-first PWA + full-width desktop Student Wallet
│   │   ├── RegistrarKiosk.jsx    # Public 2-Station Kiosk Terminal + Simulated Printing
│   │   └── registrar/            # 6 separated Registrar operation pages + layout
│   └── services/
│       ├── cryptoService.js      # Web Crypto AES-256-GCM + RSA-OAEP + SHA-256 (ML-KEM ready)
│       ├── failoverClient.js     # 1500ms timeout Primary -> Backup failover wrapper
│       ├── supabaseClient.js     # Supabase JS client initialization
│       ├── supabaseRepository.js # Postgres CRUD & Realtime subscription layer
│       ├── ticketMachine.js      # Pure ticket state machine & QR URL builder
│       └── __tests__/            # Vitest unit tests (10/10 passing)
├── vercel.json                   # SPA fallback rewrites for Vercel
└── vite.config.js                # Vite 6 + Tailwind 4 + Workbox PWA config
```

---

## Quick Start & Supabase Setup

### 1. Install Dependencies
```bash
npm install
```

### 2. Setup Supabase (Single SQL File)
1. Open your Supabase project → **SQL Editor**.
2. Paste and run [`supabase/schema.sql`](supabase/schema.sql).
   - Creates `users`, `tickets`, `walkin_queue`, and `audit_logs`, enables RLS and Realtime, and seeds **only user accounts** (no mock tickets or codes).

### 3. Configure Environment Variables
Copy `.env.example` to `.env`:
```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
VITE_APP_URL=https://kuha-beta.vercel.app
```

### 4. Run Locally
```bash
npm run dev
```

### Seeded Accounts (`supabase/schema.sql`)

| Role | Email | Password | Access |
| :--- | :--- | :--- | :--- |
| **Student** | `juan.delacruz@uspf.edu.ph` | `student123` | `/student` |
| **Student** | `maria.santos@uspf.edu.ph` | `student123` | `/student` |
| **Student** | `carlo.reyes@uspf.edu.ph` | `student123` | `/student` |
| **Student** | `anne.villanueva@uspf.edu.ph` | `student123` | `/student` |
| **Student** | `student.demo@uspf.edu.ph` | `student123` | `/student` |
| **Registrar** | `registrar@uspf.edu.ph` | `registrar123` | `/registrar` |
| **Registrar** | `registrar.counter2@uspf.edu.ph` | `registrar123` | `/registrar` |
| **Registrar** | `registrar.admin@uspf.edu.ph` | `registrar123` | `/registrar` |
| **Kiosk** | *(Public — no sign-in required)* | — | `/kiosk` |

---

## Verification & Quality Checks

```bash
npm test      # Vitest unit tests (ticketMachine, failoverClient, cryptoService)
npm run lint  # Oxlint zero-config static analysis
npm run build # Production Vite + Workbox PWA bundle
```
