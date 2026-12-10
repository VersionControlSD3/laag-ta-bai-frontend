# Software Test Documentation (STD) & Quality Assurance Report

**Project:** Laag ta bAI — AI Travel Companion PWA for Cebu Heritage Sites  
**Module:** Frontend Progressive Web Application (`laag-ta-bai-frontend`)  
**Version:** `0.1.0`  
**Document Type:** Software Test Documentation (STD) & QA Execution Report  
**Prepared By:** `[Your Full Name]` — QA / Testing Lead  
**Course / Section:** Software Development 3 (`[Section / Group]`)  
**Submitted To:** `[Instructor Name]`  
**Date:** November 23, 2026  

---

## 1. Executive QA Summary

This document defines the testing strategy, test environment, test cases, execution results, and acceptance criteria for the **Laag ta bAI** frontend Progressive Web App (PWA). To balance academic rigor with practical delivery for a course project, quality assurance is organized into a **streamlined 3-stage testing pipeline**:

1. **Stage 1 — Unit & Component Testing** *(Automated via Vitest)*
2. **Stage 2 — Integration, API & Functional Testing** *(Automated page/API-contract tests + live backend API & manual feature checks)*
3. **Stage 3 — User Acceptance Testing (UAT)** *(Manual end-to-end checklist & usability verification on staging)*

### Latest Automated Quality Gate Results

All automated CI quality gates were executed locally against the current codebase (`v0.1.0`) and **passed with 0 failures**:

| Quality Gate | Command | Tool | Result | Metrics / Notes |
| :--- | :--- | :--- | :--- | :--- |
| Static Code Analysis | `npm run lint` | ESLint 10 | **PASS** | 0 errors, 0 warnings |
| Static Type Checking | `npm run typecheck` | TypeScript 6 (`tsc -b`) | **PASS** | 0 type errors |
| Automated Test Suite | `npm test` | Vitest 5.0.5 + Testing Library | **PASS** | **12/12 files passed, 92/92 tests passed** (9.42s) |
| Production & PWA Build | `npm run build` | Vite 8.3.4 + `vite-plugin-pwa` 2.0 | **PASS** | Built in 679ms; 55 precache entries (`1888.38 KiB`) |

---

## 2. Testing Strategy & 3-Stage Scope

### 2.1 Streamlined 3-Stage Testing Model

| Stage | Primary Goal | What Belongs Here | Method / Tools |
| :--- | :--- | :--- | :--- |
| **Stage 1: Unit & Component Testing** | Verify isolated logic, validations, error mappers, and reusable UI components behave correctly in isolation. | Image validation (`image.ts`), API client retry/header/error logic (`client.ts`), `signInErrorMessage`, `activeQuests`, `BottomNav`, `XpBar`. | Automated (`Vitest`, `@testing-library/react`, `jsdom`) |
| **Stage 2: Integration, API & Functional Testing** | Verify screens, routing, state/providers, **REST API endpoints/contracts**, and live frontend–backend data flow work together cleanly. | Page-level React tests (`Explore`, `Archives`, `Mastery`, `Profile`, `Onboarding`, `Permissions`, `Login`, `SignUp`, `Landmark`), **API endpoint testing** (`/v1/*` via mocked fetch + Postman / live staging API), and manual functional verification of camera scan (`ScanPage`) & AI chat (`ChatPage`). | Automated (`Vitest` + `renderRoutes` + `mockFetch`) + Postman / Manual live staging checks |
| **Stage 3: User Acceptance Testing (UAT)** | Confirm the deployed PWA satisfies end-user requirements, mobile ergonomics (48×48 touch targets, portrait layout, light/dark themes), and offline usability before final submission. | Full end-to-end traveler scenarios on real devices/browsers against `staging`, offline PWA install & saved-story access, usability feedback. | Manual UAT Checklist & Tester Sign-Off |

> **Where API Testing Fits:**  
> - **Isolated API client behavior** (bearer token attachment, retry on `502`/`503`/`504`, no retry on `4xx`, network error reporting) is verified in **Stage 1** (`src/api/client.test.ts`).  
> - **Endpoint & frontend–backend contract testing** (`POST /v1/auth/login`, `GET /v1/landmarks`, `POST /v1/scan`, `POST /v1/chat`, `GET/PATCH /v1/me`, `GET /v1/quests`, `POST /v1/me/visits`) belongs in **Stage 2 (Integration, API & Functional Testing)**, since its purpose is validating communication across system boundaries.

### 2.2 Scope Boundaries

- **In Scope:** All frontend screens in `src/routes.tsx`, API client & TanStack Query hooks (`src/api/`), Supabase & dev authentication flows, form validation (including 18+ DOB enforcement), offline bookmarking & PWA service worker caching, Light/Dark/System theming, accessibility semantics (`aria-*`, roles, focus management), and mobile responsiveness.
- **Out of Scope:** Internal backend database schema unit tests, Gemini LLM model training/accuracy tuning, third-party infrastructure SLA (Vercel / Supabase uptime), and high-load stress testing.

### 2.3 Entry & Exit Criteria

- **Entry Criteria:** Feature branch builds cleanly, required environment variables are documented in `.env.example`, and code changes follow repository conventions (`CONTRIBUTING.md`).
- **Exit Criteria:**
  1. `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build` all pass in GitHub Actions CI (`.github/workflows/ci.yml`).
  2. 100% of automated tests pass (`92/92`).
  3. All critical Stage 2 API/Functional tests and Stage 3 UAT scenarios pass on the `staging` deployment with no unresolved Critical or High severity defects.

---

## 3. Test Environment & Tools

| Category | Specification |
| :--- | :--- |
| **Application Framework** | React `19.3.1`, TypeScript `~6.0.3`, Vite `8.3.4`, React Router `8.4.0`, Tailwind CSS `4.3.3` |
| **Data & Auth Layer** | TanStack React Query `5.104.3`, `@supabase/supabase-js` `2.118.0`, Workbox / `vite-plugin-pwa` `2.0.0` |
| **Automated Test Stack** | Vitest `5.0.5`, `@testing-library/react` `16.3.3`, `@testing-library/user-event` `14.6.8`, `@testing-library/jest-dom` `7.0.1`, `jsdom` `29.1.1` |
| **CI/CD Pipeline** | GitHub Actions (`.github/workflows/ci.yml` & `deploy.yml`), Vercel Staging & Production deployments |
| **Manual / API Test Tools** | Chrome DevTools (Mobile Emulation + Network Offline toggle), Postman (API endpoint checks), Physical Smartphone (PWA & Camera/GPS check) |
| **Runtime Requirement** | Node.js `>= 22.12` |

---

## 4. Stage 1 — Unit & Component Test Report (Automated)

**Summary:** **4 test files / 20 tests** (+ 2 unit `describe` blocks colocated with feature suites) — **100% PASS**.

| Test ID | Test File | Module Under Test | Key Scenarios Verified | Count | Status |
| :--- | :--- | :--- | :--- | :---: | :---: |
| `TC-UNIT-01` | `src/lib/image.test.ts` | Image Upload Validator (`checkImageMeta`) | Accepts 1280×720 JPEG & portrait PNG; recognizes `.HEIC` by extension; rejects photos `< 720p`, unsupported formats (GIF), and files `> 10 MB`. | 6 | **PASS** |
| `TC-UNIT-02` | `src/api/client.test.ts` | API Fetch Client (`apiRequest`, `ApiError`) | Unwraps `{ data }` & attaches `Authorization: Bearer`; retries `503` with exponential backoff (`SRS 3.3.1.3`); throws `ApiError` without retrying `4xx`; returns `network_error` after 3 failed attempts. | 4 | **PASS** |
| `TC-UNIT-03` | `src/components/BottomNav.test.tsx` | Bottom Navigation (`BottomNav`) | Links all 5 tabs (`/`, `/archives`, `/scan`, `/mastery`, `/profile`) with accessible names; marks only active route with `aria-current="page"`; keeps Explore inactive on nested routes; displays visible label on active tab rather than relying on color alone. | 8 | **PASS** |
| `TC-UNIT-04` | `src/components/XpBar.test.tsx` | XP Progress Bar (`XpBar`) | Displays current vs. next-level XP with accurate `aria-valuenow` progress bar; handles top rank (`Legend of Sugbo` / Max rank) cleanly. | 2 | **PASS** |
| `TC-UNIT-05` | `src/pages/MasteryPage.test.tsx` *(unit block)* | Quest Sorting (`activeQuests`) | Drops completed quests, orders active quests nearest to completion first, and preserves API order on ties. | *(1)* | **PASS** |
| `TC-UNIT-06` | `src/pages/authentication/LoginPage.test.tsx` *(unit block)* | Error Mapper (`signInErrorMessage`) | Maps HTTP 401, network errors, unconfirmed email errors, `TypeError`, and null errors to readable traveler-friendly messages. | *(1)* | **PASS** |

---

## 5. Stage 2 — Integration, API & Functional Test Report

### 5.1 Automated Page & Route Integration Tests (Vitest)

**Summary:** **8 test files / 72 tests** — **100% PASS** (verified via `renderRoutes`, `renderPage`, and `mockFetch` from `src/test/render.tsx`).

| Test ID | Test File | Feature / Route(s) | Key Scenarios Verified | Count | Status |
| :--- | :--- | :--- | :--- | :---: | :---: |
| `TC-INT-01` | `src/pages/app.test.tsx` | App Shell, First-Run, Landmark Detail, Permissions (`/`, `/landmarks/:id`, `/permissions`, `/login`) | Redirects first-time visitors to `/splash`; renders Explore + BottomNav once onboarded; displays landmark story sections, scan match confidence badge, missing-section fallback, and 404 state; saves offline bookmark to `localStorage` (`SRS 3.6.3.2`); handles denied & partial camera/location permission states; offers dev sign-in when Supabase is unconfigured. | 9 | **PASS** |
| `TC-INT-02` | `src/pages/OnboardingPage.test.tsx` | Onboarding Flow (`/onboarding`) | Walks 3 slides → Permissions → Create Account; updates ARIA live region on slide changes; supports pointer swipe left/right and ignores cancelled swipes; displays photo headlines & language indicator; Skip button routes to Login. | 6 | **PASS** |
| `TC-INT-03` | `src/pages/authentication/LoginPage.test.tsx` | Login & API Auth (`/login`, `POST /v1/auth/login`) | Renders accessible form, guest & register links, and 48px password visibility toggle; blocks empty/invalid input client-side; signs in via Supabase or `POST /v1/auth/login` and stores session; displays readable error on 401; handles Google OAuth error; redirects already-signed-in users; applies day/night imagery based on theme. | 13 | **PASS** |
| `TC-INT-04` | `src/pages/authentication/SignUpPage.test.tsx` | Registration & Legal Routes (`/register`, `/terms`, `/privacy`) | Validates all required fields; live-tracks password rules (8+ chars, uppercase, number) & confirmation match; enforces **18+ minimum age** in calendar picker and on submit; remembers selected month on reopen; toggles day/night background by theme; opens `/terms` and `/privacy` in new tabs and renders both legal pages properly. | 12 | **PASS** |
| `TC-INT-05` | `src/pages/ExplorePage.test.tsx` | Explore & Nearby Discovery (`/`, `GET /v1/landmarks`) | Explains geolocation rationale before requesting permission; fetches nearby landmarks (`radiusKm`, `lat`) and renders distances; handles permission-denied state with retry; displays empty state (`No matches`) on unmatched search queries. | 3 | **PASS** |
| `TC-INT-06` | `src/pages/ArchivesPage.test.tsx` | Bookmarks & Visit History (`/archives`, `GET /v1/me`) | Displays local bookmarks + API visit history; avoids fake sample data on empty accounts; removes bookmarks with **Undo** toast restoration; prompts signed-out users for history while preserving local bookmarks; labels `Scanned`, `Visited`, `Viewed` with icon + text; groups history newest-first (`Today`, `Yesterday`); displays offline mode banner on browser `offline` event; offers retry on API failure; enforces theme palette tokens. | 10 | **PASS** |
| `TC-INT-07` | `src/pages/MasteryPage.test.tsx` | Mastery, Quests & Badges (`/mastery`, `/mastery/quests`, `/mastery/badges`, `GET /v1/me`, `GET /v1/quests`) | Displays rank, level, XP progress bar with screen-reader label, and Awards/Streak/Visited stats; sorts active quests nearest to completion; labels locked/unlocked badges in text (not color alone); shows newcomer welcome state; handles API error with retry; navigates to "See all quests" and "See all badges"; prompts signed-out travelers while still listing quests. | 8 | **PASS** |
| `TC-INT-08` | `src/pages/ProfilePage.test.tsx` | Profile & Preferences (`/profile`, `GET /v1/me`, `PATCH /v1/me`) | Keeps preferences accessible when signed out; retries failed `GET /v1/me`; renders profile, stats, XP, and earned badges; validates & saves edits via `PATCH /v1/me`; switches Appearance (`System default`, `Light`, `Dark`); toggles 3 independent notification switches; supports keyboard `Escape` + focus restoration in Language modal; syncs English/Cebuano preference via `PATCH /v1/me` and shows API errors; confirms logout in modal; displays live browser permission statuses. | 11 | **PASS** |

---

### 5.2 API Endpoint Integration Test Matrix (Staging / Postman)

Use this checklist to record live frontend ↔ backend API verification against the staging API (`VITE_API_URL`, endpoints defined in `src/api/client.ts`):

| Test ID | Endpoint | Method | Auth | Test Scenario | Expected Response | Actual Result | Status |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- | :---: |
| `TC-API-01` | `/v1/auth/login` | `POST` | None | Valid traveler email & password | `200 OK` with `{ data: { user, session } }` | *[Fill after staging run]* | `[ ] PASS / FAIL` |
| `TC-API-02` | `/v1/auth/login` | `POST` | None | Wrong password | `401 Unauthorized` with `{ error: { code, message } }`; frontend shows readable alert | *[Fill after staging run]* | `[ ] PASS / FAIL` |
| `TC-API-03` | `/v1/landmarks` | `GET` | None | List landmarks with `?q=` search and `?lat=&lng=&radiusKm=` | `200 OK` returning array of matching `LandmarkSummary` records | *[Fill after staging run]* | `[ ] PASS / FAIL` |
| `TC-API-04` | `/v1/landmarks/:id` | `GET` | None | Valid landmark ID vs. nonexistent ID | `200 OK` with full `story` object; `404` renders friendly not-found screen | *[Fill after staging run]* | `[ ] PASS / FAIL` |
| `TC-API-05` | `/v1/quests` | `GET` | Optional Bearer | Fetch quest list while signed in | `200 OK` returning quests with `completedLandmarkIds` | *[Fill after staging run]* | `[ ] PASS / FAIL` |
| `TC-API-06` | `/v1/scan` | `POST` | Optional Bearer | Multipart upload of valid heritage landmark photo (`>= 720p`, `<= 10 MB`) | `200 OK` with `status: "identified"`, `confidence`, `landmark`, and optional XP `progress` | *[Fill after staging run]* | `[ ] PASS / FAIL` |
| `TC-API-07` | `/v1/chat` | `POST` | Optional Bearer | Send landmark ID + user message array to `bAI` | `200 OK` returning AI `message` and optional XP `progress` | *[Fill after staging run]* | `[ ] PASS / FAIL` |
| `TC-API-08` | `/v1/me` | `GET` | Bearer | Fetch authenticated user's profile, rank, stats, badges, recent visits | `200 OK` with `Me` payload (`401` if token missing/expired) | *[Fill after staging run]* | `[ ] PASS / FAIL` |
| `TC-API-09` | `/v1/me` | `PATCH` | Bearer | Update `displayName`, `nationality`, `bio`, or `language` (`en`/`ceb`) | `200 OK` with updated `Profile`; UI refreshes immediately | *[Fill after staging run]* | `[ ] PASS / FAIL` |
| `TC-API-10` | `/v1/me/visits` | `POST` | Bearer | Check in at a landmark (`{ landmarkId }`) | `200/201` with `visit` + XP `progress`; triggers celebration toast & refreshes Mastery | *[Fill after staging run]* | `[ ] PASS / FAIL` |

---

### 5.3 Manual Functional Test Cases (`ScanPage` & `ChatPage`)

Because `ScanPage.tsx` (device camera + live AI vision) and `ChatPage.tsx` (live Gemini heritage chat) depend on hardware/live AI endpoints, execute these functional checks manually on `staging`:

| Test ID | Screen | Precondition | Test Steps | Expected Result | Status |
| :--- | :--- | :--- | :--- | :--- | :---: |
| `TC-FUNC-01` | Scan (`/scan`) | User on `/scan` | 1. Tap **Upload** and choose a photo smaller than 720p or a `.gif` file. | Client blocks upload immediately and displays a red validation alert (`role="alert"`) without calling `/v1/scan`. | `[ ] PASS / FAIL` |
| `TC-FUNC-02` | Scan (`/scan`) | Valid landmark photo ready | 1. Tap **Take photo** or **Upload** with a clear photo of a Cebu landmark (e.g., Magellan's Cross / Fort San Pedro). | Preview renders, `"Identifying landmark…"` spinner appears, and on match the app navigates to `/landmarks/:id` with `"Landmark matched · XX%"` badge. | `[ ] PASS / FAIL` |
| `TC-FUNC-03` | Scan (`/scan`) | Unrelated/blurry photo | 1. Upload a random non-landmark photo. | Displays friendly `unrecognized` / `low_confidence` message and lists closest candidate landmarks or `"Browse landmarks instead"` link. | `[ ] PASS / FAIL` |
| `TC-FUNC-04` | AI Chat (`/landmarks/:id/chat`) | Landmark detail open | 1. Tap **Ask bAI** from a landmark page.<br>2. Enter a question (e.g., *"When was this built?"*) and tap **Send**. | Greeting appears on load; `"bAI is typing…"` shows while pending; formatted Markdown reply renders and persists in `localStorage` on page refresh. | `[ ] PASS / FAIL` |
| `TC-FUNC-05` | AI Chat (`/landmarks/:id/chat`) | Active chat with >= 2 messages | 1. Test **Copy chat**, **Export chat**, and **Clear chat** icon buttons in the header. | Copy places transcript in clipboard; Export downloads `laag-ta-bai-<id>-chat.txt`; Clear resets messages back to the initial greeting. | `[ ] PASS / FAIL` |

---

## 6. Stage 3 — User Acceptance Testing (UAT) Checklist

Perform UAT on the deployed **staging** URL using a mobile device (or Chrome DevTools mobile viewport) with classmates, pilot testers, or group members:

| Test ID | User Story / Requirement | Acceptance Criteria | Tester | Status | Notes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| `TC-UAT-01` | First-Time Onboarding & Account Creation | New user completes Splash → 3 Onboarding slides → Permissions → Sign Up (validates 18+ age) without confusion. | `[Name]` | `[ ] PASS / FAIL` | |
| `TC-UAT-02` | Heritage Discovery & Location | User searches landmarks, shares location, sees nearby sites sorted by distance, and reads a full landmark story. | `[Name]` | `[ ] PASS / FAIL` | |
| `TC-UAT-03` | Scan-to-Story & AI Companion (`bAI`) | User scans/uploads a landmark photo, reaches its story page, and gets a helpful heritage answer from `bAI`. | `[Name]` | `[ ] PASS / FAIL` | |
| `TC-UAT-04` | Gamification (XP, Quests & Badges) | Completing a scan/check-in awards XP, triggers celebration UI, updates rank/streak on Mastery & Profile, and logs visit in Archives. | `[Name]` | `[ ] PASS / FAIL` | |
| `TC-UAT-05` | Offline PWA & Saved Bookmarks (`SRS 3.6.3.2`) | User bookmarks a landmark, enables Airplane Mode / Offline mode, reopens the app, sees the offline banner, and can still read the saved story. | `[Name]` | `[ ] PASS / FAIL` | |
| `TC-UAT-06` | Mobile Usability, Themes & Accessibility | App installs as PWA, renders cleanly in portrait mobile layout with comfortable 48×48 touch targets, and switches cleanly between Light and Dark themes. | `[Name]` | `[ ] PASS / FAIL` | |

---

## 7. Defect Log & Known Coverage Gaps

### 7.1 Defect Tracking Log

Record any issues discovered during Stage 2 or Stage 3 testing here before final submission:

| Defect ID | Date Found | Stage | Module / Screen | Severity | Description & Steps to Reproduce | Status | Resolution / Commit |
| :--- | :--- | :---: | :--- | :---: | :--- | :---: | :--- |
| `BUG-001` | *YYYY-MM-DD* | Stage 2 / 3 | *e.g., ScanPage* | *Low / Med / High / Critical* | *[Describe observed vs. expected behavior]* | *Open / Fixed / Verified* | *[PR # or fix notes]* |

### 7.2 Transparent Coverage Notes (For Instructor Review)
- **Automated Coverage Strength:** 12 automated test files covering **92 test cases** across core utilities, API retry/error handling, navigation, authentication (Supabase & REST API), onboarding, Explore, Archives, Mastery, Profile, Landmark detail, and Permissions.
- **Manual Coverage Scope:** `ScanPage` (`src/pages/ScanPage.tsx`) and `ChatPage` (`src/pages/ChatPage.tsx`) rely on hardware camera/file input and live AI API responses; they are validated through **Stage 2 Manual Functional & API Testing** (`TC-API-06`, `TC-API-07`, `TC-FUNC-01`–`TC-FUNC-05`) and documented as candidates for future automated tests.

---

## 8. Submission Evidence Checklist & QA Sign-Off

### Evidence to Attach When Submitting to Instructor
- [ ] Screenshot of `npm test` showing **12 passed (12), 92 passed (92)**
- [ ] Screenshot of `npm run lint`, `npm run typecheck`, and `npm run build` succeeding
- [ ] Screenshot of GitHub Actions CI green check on the repository
- [ ] Screenshot(s) of Postman / Staging API responses (`TC-API-01` to `TC-API-10`)
- [ ] Mobile screenshots of Staging app in Light/Dark mode and Offline mode (`TC-UAT-01` to `TC-UAT-06`)

### QA Sign-Off

| Role | Name | Signature / Initials | Date |
| :--- | :--- | :--- | :--- |
| **Prepared By (QA Lead)** | `[Your Full Name]` | | `2026-11-23` |
| **Reviewed By (Project Lead)** | `[Project Lead Name]` | | |
| **Approved By (Instructor)** | `[Instructor Name]` | | |
