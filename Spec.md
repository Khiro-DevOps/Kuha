# System Specification: Online Document Appointment & QR Kiosk System (Hackathon MVP)

## 1. Overview
A resilient, self-service university registrar document request and claiming platform designed to eliminate long physical queues and prevent document tampering. Students request and pay for documents online to receive a **single-use QR Claim Ticket** paired with a **6-digit numeric PIN**. Documents are claimed and printed on-demand at a **Registrar Express Kiosk**, while walk-ins and locked tickets are handled at a dedicated counter.

* **Target Scope:** 3-Hour Hackathon MVP
* **Core Office:** University Registrar
* **Key Value Props:** Zero-queue express claiming, two-factor QR+PIN verification, burn-on-print anti-fraud, crypto-agile archival security, and zero-downtime backend failover.

---

## 2. Tech Stack & Tooling
* **Frontend:** Vite + React + TypeScript + Tailwind CSS
* **Testing:** Vitest (unit tests for state machine, PIN lockout, failover logic, and crypto hashing)
* **Linting:** Oxlint (fast zero-config static analysis)
* **Cryptography:** Native Web Crypto API (`RSA-OAEP` + `AES-GCM` hybrid envelope + `SHA-256` document integrity hash)
* **QR Generation & Scanning:** `qrcode.react` (ticket rendering) + simulated/camera QR input at Kiosk
* **Backend / Failover:** Dual-Node Express/Node API (Primary `:4001`, Backup `:4002`) OR Client-Side Distributed Failover Layer with a live **"Simulate Primary Node Crash"** toggle for demo reliability.

---

## 3. System Architecture & Resilience

### 3.1 Distributed Failover Strategy
To guarantee uptime during peak enrollment/graduation periods:
1. **Primary Node** handles all read/write requests by default.
2. **Health-Check Wrapper:** Every API call runs through a resilient client wrapper with a short timeout (e.g., `1500ms`).
3. **Automatic Failover:** If the Primary Node fails or returns `5xx`, the client automatically reroutes the request to the **Backup Node** and surfaces a non-intrusive status badge (`Failover Active: Backup Node`).
4. **Demo Control:** The Registrar Dashboard includes a **"Simulate Primary Crash"** toggle to demonstrate live zero-downtime failover to judges.

### 3.2 Security & Crypto-Agility (Panel Defense)
* **Confidentiality (Hybrid Encryption):** Archived document payloads are encrypted using **AES-256-GCM** for speed, with the symmetric key wrapped via **RSA-OAEP**.
* **Post-Quantum Readiness:** The encryption service is abstracted behind a crypto-agile interface, allowing `RSA-OAEP` to be swapped for NIST-standardized **Lattice-based ML-KEM (Kyber)** to mitigate "Harvest Now, Decrypt Later" threats.
* **Integrity:** Every generated ticket and document payload carries a **SHA-256 hash** to prevent tampering.

---

## 4. Application Routes & 2-Station Model

### Route 1: Student Portal (`/student`)
* **Request Form:** Select document type (TOR, Good Moral, Certificate of Enrollment, Diploma) and quantity.
* **Claimant Selection (Option A — Kiosk-Driven):**
  * **Self-Claim:** Standard flow.
  * **Representative Claim:** Student enters Representative's Full Name and checks a **Digital Authorization Consent** box. Sharing the QR + 6-digit PIN serves as digital authorization.
* **Payment:** Simulated instant checkout (GCash / Maya / Card mock) → Auto-accepts request upon payment confirmation.
* **Ticket Output:** Displays the **QR Claim Ticket**, **6-Digit PIN** (e.g., `482-910`), **Expiration Date** (`created_at + 30 days`), and a copy/screenshot button.

### Route 2: Registrar Kiosk (`/kiosk`)
Divides traffic into **2 Stations**:
* **Station 1 — Express Appointment Kiosk (QR + PIN):**
  1. Student/Rep scans QR (or clicks **"Simulate Scan"** / pastes Ticket ID for demo speed).
  2. System checks ticket status (`ACTIVE`, `CLAIMED`, `LOCKED`, `EXPIRED`).
  3. If `ACTIVE`, opens the **6-Digit PIN Modal**.
  4. **Correct PIN:** Triggers browser print dialog (`window.print()`) with formatted official document preview → Immediately transitions ticket to `CLAIMED` (or `CLAIMED_BY_REP`) and burns the QR.
  5. **Wrong PIN:** Increments `failed_attempts`. At **3 failed attempts**, transitions ticket to `LOCKED` and instructs the user to proceed to **Station 2 (Registrar Counter)**.
* **Station 2 — Walk-In Queue Generator:**
  * One-tap **"Get Walk-in Queue Number"** button (e.g., `WLK-001`) that pushes a ticket directly to the Registrar Dashboard's Walk-in Queue.

### Route 3: Registrar Dashboard (`/registrar`)
* **2-Station Monitor:**
  * **Station 1 Feed:** Live log of Express Kiosk prints (`CLAIMED` / `CLAIMED_BY_REP`).
  * **Station 2 Queue:** Active Walk-in queue numbers (`Call Next`, `Complete`) + **Locked Tickets** queue (allows Registrar to verify physical ID and manually `Unlock & Reset PIN`).
* **Audit Logs:** Immutable timestamped log of all events (`REQUEST_CREATED`, `PIN_FAILED`, `TICKET_LOCKED`, `DOCUMENT_PRINTED`, `CLAIMED_BY_REP`, `NODE_FAILOVER`).
* **System Health Panel:** Shows Primary/Backup node status + **"Simulate Primary Crash"** toggle.
### 4.1 Student Portal PWA (`/student`)
The Student Portal is packaged as a **Progressive Web App (PWA)** using `vite-plugin-pwa` so students can install it on their phones and access their active QR Claim Tickets offline.

* **Installability:** Served with a Web App Manifest (`display: "standalone"`, `start_url: "/student"`, app icons, and theme color).
* **Offline Ticket Wallet:** Active QR Claim Tickets, 6-digit PINs, and expiration dates are cached locally (`localStorage` / Service Worker precache) so students can present their QR at the kiosk with zero internet connection.
* **Mobile-First Viewport:** Designed for portrait phone screens with touch-friendly targets, safe-area padding, and hidden scrollbars for a native app feel.
* **Scope Separation:** Only `/student` is targeted as the PWA entry point; `/kiosk` and `/registrar` remain desktop/tablet web views. /
---

## 5. Ticket State Machine

```text
[PAID / AUTO-ACCEPTED]
         │
         ▼
      ACTIVE  ◄─── (Valid for 30 days; remains ACTIVE on QR scan)
      │  │  │
      │  │  └──► (Past expires_at) ──────────────► EXPIRED
      │  │
      │  └─────► (3x Wrong PIN at Kiosk) ────────► LOCKED (Route to Station 2)
      │                                               │
      │                                      (Registrar Override)
      │                                               │
      │                                               ▼
      │                                            ACTIVE
      │
      └────────► (Correct PIN + Print Triggered) ─► CLAIMED / CLAIMED_BY_REP (Burned)