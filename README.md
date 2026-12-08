# laag-ta-bai-frontend

Progressive web app for **Laag ta bAI**, the AI travel companion for Cebu heritage sites:
scan a landmark, hear its story, ask the AI guide, and earn XP and badges as you explore.

The backend lives in [`laag-ta-bai-api`](https://github.com/VersionControlSD3/laag-ta-bai-api);
its [`openapi.yaml`](https://github.com/VersionControlSD3/laag-ta-bai-api/blob/development/openapi.yaml)
is the contract this app follows. UI and palette follow the team's Expo prototype
(`Reference_LaagtabAI`), rebuilt for the web as the SRS requires (React PWA).

| | |
|---|---|
| UI | React 19, TypeScript, Tailwind CSS 4, lucide icons |
| Build | Vite 8 + `vite-plugin-pwa` (installable, offline shell, portrait) |
| Routing / data | React Router, TanStack Query |
| Auth | Supabase Auth (`@supabase/supabase-js`, publishable key only) |
| Tests | Vitest + Testing Library (jsdom) |
| Hosting | Vercel, deployed by GitHub Actions |

## Quick start

Requires Node.js 22.12+ and npm. Run the API first (`laag-ta-bai-api`: `npm ci && npm run dev`).

```sh
npm ci
cp .env.example .env.local   # defaults work with the local API
npm run dev                  # http://localhost:5173
```

Without Supabase values, the sign-in screen offers **Continue as dev traveler**, which works
with the API's memory mode. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` for real
accounts (and point the API at the same Supabase project).

**Google sign-up** needs a one-time Supabase setup (nothing to commit — the keys stay in
Supabase):

1. Supabase Dashboard → *Authentication* → *Providers* → enable **Google** and paste the
   OAuth client ID and secret from Google Cloud Console.
2. Supabase Dashboard → *Authentication* → *URL Configuration* → add every origin that will
   use it to the redirect allow-list: `http://localhost:5173`, each teammate's
   `http://<lan-ip>:5173` dev URL, the Vercel preview URLs and
   `https://laag-ta-bai-frontend.vercel.app`.

Until both steps are done, "Continue with Google" fails with a provider error. Google
sign-ups also skip the sign-up form, so those accounts start without date of birth or
nationality (added later from the Profile screen).

**Password recovery** uses the frontend origin where the reset request was made. In the
Supabase Dashboard under **Authentication → URL Configuration → Redirect URLs**, add the
full reset URL for each origin you use, including `http://localhost:5173/reset-password`
for local development and `https://laag-ta-bai-frontend.vercel.app/reset-password` for production.
The reset email replaces Supabase's default with
[`supabase/templates/recovery.html`](supabase/templates/recovery.html). Under
**Authentication → Emails → Reset password**, set the subject to
`Reset your Laag ta bAI password` and paste the file's contents as the body. Do this for each
Supabase project (staging and production) and again whenever the file changes.
Users outside the Supabase project team need [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp)
to receive reset emails.

**Sign-up confirmation email** replaces Supabase's default with
[`supabase/templates/confirmation.html`](supabase/templates/confirmation.html). In the Supabase
Dashboard under **Authentication → Emails → Confirm signup**, set the subject to
`Confirm your Laag ta bAI account` and paste the file's contents as the body. Do this for each
Supabase project (staging and production) and again whenever the file changes. The same email is
sent when the app resends a confirmation link.

To test on a phone on the same Wi-Fi: `npm run dev -- --host`, open the printed network URL,
and add that origin to the API's `CORS_ORIGINS`. Camera capture and geolocation need HTTPS
outside `localhost`, so use a deployed preview (or a tunnel) for full device testing.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Vite dev server |
| `npm run build` | Typecheck (`tsc -b`) and production build to `dist/` with the service worker |
| `npm run preview` | Serve the production build locally (test PWA install and offline) |
| `npm run lint` | ESLint |
| `npm test` | Vitest |

## Environment variables

See [`.env.example`](.env.example). All are `VITE_` variables, bundled into the browser and
therefore **public**. Never put a secret key, database password or account login in one.

| Variable | Required | Notes |
|---|---|---|
| `VITE_API_URL` | yes | API base URL. Default `http://localhost:3000` |
| `VITE_SUPABASE_URL` | for real accounts | Supabase project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | for real accounts | Publishable / anon key |
| `VITE_GOOGLE_MAPS_API_KEY` | for the Explore map | Browser key with Maps JavaScript API enabled and a website restriction for the app's origin |

## Screens

| Route | Screen |
|---|---|
| `/onboarding` | First-run onboarding (three slides) |
| `/login`, `/register` | Supabase sign-in / sign-up (or dev sign-in) |
| `/forgot-password` | Request a password reset email |
| `/reset-password` | Set a new password with an active recovery session |
| `/` | Explore: search, filters, nearby (5 km), popular landmarks |
| `/scan` | Scan-to-Story: camera or gallery photo, validation, result or candidates |
| `/landmarks/:id` | Landmark detail: facts, story accordions with narration, bookmark, check-in |
| `/landmarks/:id/chat` | Ask bAI chat |
| `/archives` | Saved (offline) stories and visit history |
| `/mastery` | Rank, XP bar, streak, stats, quests and badges |
| `/profile` | Profile editing and settings (theme, language, notifications, cache, logout) |

## Documentation

- [Developer and AI-agent guide](CLAUDE.md): start here
- [Design system](docs/design-system.md): Figma tokens, components and status
- [Architecture](docs/architecture.md)
- [CI/CD and deployment](docs/ci-cd.md)
- [Team Git workflow (visual guide)](docs/team-workflow.html): branches, PRs, staging and production
- [Branching and branch protection](docs/branching.md)
- [Contributing](CONTRIBUTING.md)
