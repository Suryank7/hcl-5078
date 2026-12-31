# Gatekeeper Frontend Visual Reconstruction Report

Date: 2026-12-20
Scope: `Gatekeeper-project/frontend/` only. No backend, API contract, auth, routing, deployment, or test-contract changes outside the frontend visual reconstruction.

## 1. Objective and source of truth

Reconstruct all 9 Gatekeeper frontend screens plus the shared application shell to visually match pages 7–15 of `Gatekeeper_Frontend_Screen_Design_Specification.pdf` while preserving every existing backend integration and behavior:

- Login (`username` + `password`, in-memory JWT session), role-aware tenant/platform modes, protected routes, logout.
- TanStack Query data fetching, route CRUD + status/version history, route-aware analytics, paginated usage explorer, request details, live service health checks.
- Existing DTOs/API calls, route paths, form validation, error handling, loading/empty/no-telemetry/401/403/404/409/5xx/stale states.
- Responsive behavior (`≥1280`, `900–1279`, `600–899`, `<600`), accessibility, reduced motion, keyboard focus, text + color status, chart alternatives.
- No mockup image is used as a production asset, CSS background, or UI texture. Mockups live only under `docs/design-reconstruction/references/` for QA.

Visual source of truth: the 9 extracted 1600×1000 mockups in `docs/design-reconstruction/references/pdf-mockups/`:

`01-sign-in.png`, `02-overview.png`, `03-route-registry.png`, `04-route-details.png`, `05-route-form.png`, `06-analytics-overview.png`, `07-usage-explorer.png`, `08-request-details.png`, `09-services.png`.

## 2. Original UI audit (starting state vs target)

The starting frontend was functionally complete but visually generic and not aligned with the specification mockups:

| Area | Starting-state finding | Reconstruction action |
| --- | --- | --- |
| Shell geometry | Sidebar/topbar proportions and content padding did not reproduce the 260px sidebar / 92px topbar / 1250px content column (x300–1550 at 1600px). | Rebuilt `AppShell`, `Sidebar`, `Topbar`; set exact shell sizes, borders, content padding, and page header/badge positions. |
| Typography | System/fallback stack rather than the specification's Inter look; inconsistent heading/caption scale. | Self-hosted Inter variable font (`public/fonts/inter-latin-variable.woff2`), standardized type scale/weights/letter spacing. |
| Design tokens | Partial palette/radii/shadow tokens; visual drift between pages. | Centralized `#F4F6FB` canvas, `#FFFFFF` surface, `#18243B` text, `#6B7890` secondary, `#E3E8F1` border, semantic colors (`#6558E8`, `#377AE6`, `#24976D`, `#CE8B2C`, `#D75B64`), 4/8/12/16/24/32 spacing, 8/12/16–18 radii, restrained shadows. |
| Shared components | Pages styled ad hoc; inconsistent cards, tables, pills, fields, dialogs, empty/loading/error states. | Standardized shared components (`PageHeader`, `MetricCard`, `DataTable`, `StatusPill`, `FilterBar`, `FormField`, `EmptyState`, `ConfirmDialog`, `Toast/Alert`, buttons, inputs/selects/textarea, cards, tabs, charts, `TimeRangeMenu`). |
| Screen layouts | Screen compositions differed from the mockups in column split, card heights, filter strips, table density, and detail layouts. | Rebuilt all 9 pages and tuned geometry against extracted 1600×1000 mockup measurements (see `tools/measure4.py`, `tools/measure4.out.txt`, `tools/geometry.json`). |
| Truthfulness issue | Mockup illustrations include design-only controls (`DESIGN PREVIEW`, dead-looking topbar search/bell, filter fields unsupported by backend, sample data). | Replaced with truthful, functional equivalents: route search navigates to registry query, bell links to Services, scope/role badges reflect session, only supported analytics/usage filters are shown, all displayed values come from APIs. |
| Responsive/a11y risk | Tables, side panels, drawer, and filter strips lacked consistent breakpoint behavior; icon-only affordances needed names. | Added breakpoint-specific layouts in `responsive.css`, horizontal table scroll, drawer with labelled trigger, sr-only chart text alternatives, focus-visible rings, reduced-motion handling, semantic headings/landmarks/ARIA tabs. |

Intentional contract differences retained from the existing app/tests: `Username` instead of mockup's illustrative `Email address`; `Welcome back` visible heading with sr-only `Sign in —`; exact service names/health metadata; route form backend-required fields; analytics test cards kept below the fold.

## 3. Files added/modified (inside `frontend/`)

### Design system and assets
- `public/fonts/inter-latin-variable.woff2` (new, self-hosted font).
- `src/styles/tokens.css`, `src/styles/base.css`, `src/styles/layout.css`, `src/styles/components.css`, `src/styles/components2.css`, `src/styles/pages.css`, `src/styles/responsive.css`, `src/styles/global.css`.

### Shared components and utilities
- `src/components/common/Breadcrumb.tsx`, `Button.tsx`, `Card.tsx`, `DataTable.tsx`, `EmptyState.tsx`, `ErrorAlert.tsx`, `FormField.tsx`, `Input.tsx`, `Select.tsx`, `Textarea.tsx`, `IconButton.tsx`, `StatusPill.tsx`, `FilterBar.tsx`, `MetricCard.tsx`, `PageHeader.tsx`, `ConfirmationDialog.tsx`, `Toast.tsx`, `LoadingSkeleton.tsx`, `TimeRangeMenu.tsx` (new).
- `src/lib/format.ts` (count/duration/date/time/bucket formatting, response-group/status/outcome tone helpers, relative ISO time).
- Focused markup/class adjustments in `src/pages/overview/OverviewPage.tsx` and other page components to support mockup geometry and truthful states.

### Layouts and pages
- `src/layouts/AppShell.tsx`, `Sidebar.tsx` (`id="primary-sidebar"`), `Topbar.tsx`.
- `src/pages/auth/SignInPage.tsx`.
- `src/pages/overview/OverviewPage.tsx`.
- `src/pages/routes/RouteRegistryPage.tsx`, `RouteDetailsPage.tsx`, `RouteFormPage.tsx`.
- `src/pages/analytics/AnalyticsOverviewPage.tsx`, `UsageExplorerPage.tsx`, `RequestDetailsPage.tsx`.
- `src/pages/services/ServicesPage.tsx`.

### QA artifacts and documentation
- `docs/design-reconstruction/references/pdf-mockups/` (extracted 1600×1000 references; extraction scripts/source PDF text under `references/` and `tools/`).
- `docs/design-reconstruction/actual/` — 9 desktop captures (1600×1000) + 11 responsive captures (1280, 1024, 768, 390).
- `docs/design-reconstruction/comparisons/` — 9 side-by-side reference/implementation sheets.
- `docs/design-reconstruction/diffs/` — 9 amplified absolute-difference maps.
- `docs/design-reconstruction/tools/capture.mjs` — Playwright/Chrome capture tool with mocked backend APIs.
- `docs/design-reconstruction/tools/functional-qa.mjs` — Playwright browser functional smoke flow (`functional-qa-results.json`).
- `docs/design-reconstruction/tools/make_comparisons.py` — builds side-by-sides, diffs, and `comparison-metrics.json`.
- `docs/design-reconstruction/tools/geometry.json` — latest measured desktop bounding boxes.
- `docs/design-reconstruction/VISUAL_QA_CHECKLIST.md` — screen-by-screen visual and responsive QA checklist.
- `docs/VISUAL_RECONSTRUCTION_REPORT.md` — this report.
- Test edit: `src/test/components.test.tsx` loading expectation updated from `Loading…` to `Loading...` to match the standardized shared loading label; no other test assertions were weakened.

## 4. Design tokens and shared components

### Tokens (`src/styles/tokens.css`)
- Colors: canvas `#F4F6FB`, surface `#FFFFFF`, surface tint `#F8F9FD`, input tint `#FBFCFE`, primary `#6558E8` (+ soft/ink/hover variants), info `#377AE6`, success `#24976D`, warning `#CE8B2C`, danger `#D75B64`, text `#18243B`, secondary `#6B7890`, muted `#8491A7`, border `#E3E8F1`, brand panel `#242B52`, logo tile `#7065F5`, service icon/soft violet `#EFEDFF`.
- Spacing: 4 / 8 / 12 / 16 / 24 / 32 scale used consistently for card padding, grid gaps, filter strips, forms, and tables.
- Radii: 8px controls, 12px compact elements, 16–18px cards, pill radii for badges.
- Typography: Inter variable, mockup-aligned display/heading/body/caption labels (uppercase micro-labels with tracking).
- Elevation: 1px `#E3E8F1` borders + restrained soft shadows.
- Motion: short transitions with `prefers-reduced-motion` overrides.
- Shell: 260px sidebar, 92px topbar, 1250px content column at 1600px; 76px icon rail at 900–1279; drawer below 900.

### Shared components
- Shell/layout: `AppShell`, `Sidebar`, `Topbar`, `PageHeader`, `Breadcrumb`.
- Data display: `MetricCard`, `Card`, `DataTable` (semantic table/caption, horizontal scroll wrapper on narrow widths), `StatusPill` (text + color), definition lists, traffic/version lists, chart wrappers with sr-only alternatives.
- Input/filters: `Input`, `Select`, `Textarea`, `FormField`, `FilterBar`, `TimeRangeMenu` (accessible custom button/listbox for time-range presets + custom range), method toggles, header-rule editor.
- Feedback/overlays: `EmptyState`, `ErrorAlert`, `LoadingSkeleton`, `ConfirmationDialog`, `Toast`/alerts, `IconButton`, `Button`.
- Charts: Recharts line/area/bar primitives configured with disabled animation, hidden nonessential axes/gridlines, consistent tooltip styling, and screen-reader summaries.

## 5. Screen-by-screen reconstruction

Geometry targets were measured from the 1600×1000 reference mockups. Latest actual measurements are in `docs/design-reconstruction/tools/geometry.json`; pixel-delta metrics in `docs/design-reconstruction/tools/comparison-metrics.json`.

| # | Screen | Key geometry (target → actual) | Comparison status | Summary of differences |
| --- | --- | --- | --- | --- |
| 01 | Sign in | Brand panel x35 y35 735×930 → x35 y35 735×930; card x865 y171 640×659 → 865,171,640×659; heading y274; form y390 | **Minor differences** | Layout/geometry/palette match. `Username` label replaces mockup `Email address` (backend auth contract); truthful session badge/footer instead of `ILLUSTRATIVE`/`DESIGN PREVIEW` labels; illustration re-drawn in code. Mean abs delta 8.32/255, 6.82% differing pixels. |
| 02 | Overview | Page header x300 y126 1250×102; KPI card x300 y248 298×188 (target y250 290×188); lower grid y464 h384 (target y466–850 h384); activity w734, components w496 | **Minor differences** | Card system, KPI row, two-column lower cards match. Real summary/health values and truthful scope labels replace sample data. Platform role shows aggregate analytics with explicit time-series-unavailable state. Mean abs delta 6.03/255, 4.41%. |
| 03 | Route registry | Filter strip y248 h84 (target y246 h83); table card y358 (target y356); row height 79 (target ~78) | **Minor differences** | Visual hierarchy and table density match. Real route rows/timestamps replace sample data; functional row action menu + confirm dialog + toasts are additions required for CRUD. 1280 media query keeps the filter strip on one row. Mean abs delta 4.45/255, 3.50%. |
| 04 | Route details | Identity x300 y248 1250×118 (target y246 h118); tabs y392 h62 (target y390 h61); grid y480 (target y478) | **Minor differences** | Identity/tab/lower-grid geometry matches. Tabs render real configuration/traffic/version data; wording/data differ from sample mockup, including truthful versioning copy. Mean abs delta 5.46/255, 3.58%. |
| 05 | Route form | Split x300 w851 / x1175 w375; right card y248 h626 ending y874, action row y779–831 (target buttons y780–832); inputs 53px `#FBFCFE`, note box `#F8F9FD` | **Major differences (intentional functional density)** | Mockup is design-only with 3 fields; the production form must expose route ID (locked on edit), display name, public path, upstream target, target prefix, rate limit, timeout, idempotency/active toggles, allowed methods, and header rules. This makes the left card 885px tall vs mockup ~628px. Right card height/actions, column split, tokens, and input styling match. Mean abs delta 5.46/255, 4.31%. |
| 06 | Analytics overview | Filters y248 h69 (target y246 h68); KPI x300 y344 298×173 (target y341 h173); lower grid y545 h328 (target y541 h328); chart card w759 h328 | **Minor differences** | Visible filters are limited to supported Time range + Granularity (no fake filter fields). Chart + response breakdown card heights match; Route breakdown and Status codes cards remain below the fold to preserve analytics functionality/tests. Real chart data/dates. Mean abs delta 6.84/255, 4.36%. |
| 07 | Usage explorer | Filter card y248 h117 (target y246 h118); table card y391 h487 (target y391); row 66px (target ~66); fields 225px wide | **Minor differences** | Functional fifth filter (`Rate limited`, supported by backend) narrows the five fields vs mockup's four ~259px fields; all fit one row and card height/table position match. Data/pagination are real. Mean abs delta 4.75/255, 3.63%. |
| 08 | Request details | Identity y252 h114 (target y246 h114); cards y392 (target y391); summary/diagnostic w734/496; card height 502px | **Minor differences** | Left summary contains additional backend fields (rate-limit metadata, organization/config version, outcome) and a 3-column secondary grid, making cards 502px tall vs mockup 463px; equal-height stretch keeps the two-card layout. Error/missing-event states preserved with specified copy. Mean abs delta 5.73/255, 3.87%. |
| 09 | Services | Cards y252 h166 (target y251 h166, gap 24); callout y834 h63 (target y835–898) | **Minor differences** | Card grid, 66px `#EFEDFF` icon tile, title columns, status actions, and callout geometry match. Compact health-details row (Service, App status, Database/Not reported, Last checked) is real functionality replacing illustrative mockup metadata while keeping 166px height. Real module names/slugs/ports/endpoints. Mean abs delta 5.67/255, 4.40%. |

All 9 side-by-side sheets and diff maps are committed under `docs/design-reconstruction/comparisons/` and `docs/design-reconstruction/diffs/`.

## 6. Responsive verification

Verified via real Chromium captures (`tools/capture.mjs`) at 1600, 1280, 1024, 768, and 390 CSS pixels:

- **≥1280 (persistent sidebar / two-column):** 260px sidebar, 92px topbar, 1250px content column at 1600; 1280 compact desktop keeps the route registry filter strip on a single row via a 1280–1439 media query; KPI row, two-column lower grids, route form split, usage table/card positions match. Captures: 9 desktop images, `overview-1280.png`, `route-registry-1280.png`.
- **900–1279 (icon rail):** sidebar collapses to a 76px icon rail with labels hidden and tooltips/accessible names retained; `.topbar__menu` remains hidden because the rail is available; KPI grid wraps to two columns; detail/request/analytics/form grids and services card grid stack cleanly. Captures: `services-1024.png`, `route-form-1024.png`.
- **600–899 (drawer + stacked panels):** drawer trigger visible in topbar; side panels/columns stack; KPI cards wrap; filter panel grid wraps to two columns; tables scroll horizontally in their card wrapper. Captures: `overview-768.png`, `usage-explorer-768.png`.
- **<600 (single column):** sign-in shows only the centered auth card; KPI/service/form cards stack in one column; drawer opens with full brand/title/user text and closes on navigation; registry/usage tables scroll horizontally. Captures: `sign-in-390.png`, `overview-390.png`, `route-registry-390.png`, `usage-explorer-390.png`, `services-390.png`.
- The mobile drawer brand subtitle overlap/truncation found during review was fixed by scoping drawer overrides to `.sidebar .sidebar__brand-text` / `.sidebar .sidebar__user-text` and verified at 390px.

See `docs/design-reconstruction/VISUAL_QA_CHECKLIST.md` for the complete breakpoint checklist.

## 7. Functional regression verification

### Browser functional QA (`tools/functional-qa.mjs`)

Executed against the Vite dev server (`http://localhost:5173`) with Playwright-driven system Chrome and route-mocked backend APIs (no backend service required). Result: **12/12 passed, 0 failed** (`tools/functional-qa-results.json`):

- Unauthenticated protected route redirects to sign-in.
- Login via `username` + `password` in-memory JWT contract; topbar username/role and KPI values verified.
- Sidebar navigation; route registry search/method/status/clear filters.
- Route creation (`POST /api/tenant/routes`) and navigation to details.
- Route edit (route ID disabled, `PUT` persisted), all three detail tabs (Configuration, Traffic, Change history).
- Analytics time-range preset and granularity filters trigger new summary/timeseries requests.
- Usage explorer filters, pagination Next/Previous, row navigation to request details.
- Usage explorer empty state (`No usage data`).
- Request details 404 state (`Event not found.`).
- Services: 3 cards, 3 success pills, `Database` metadata, per-card refresh and Refresh all hit health endpoints.
- Mobile 390px drawer open → navigate → close.
- Logout clears session; protected route redirects again.

### Unit/component tests (`npm run test`)

- Command: `cd Gatekeeper-project/frontend; npm run test` (Vitest).
- Result: **10 test files passed, 45 tests passed** (see section 8; no failures).

### Existing test contracts preserved

RouteForm textbox DOM order and `Create route` / `Save` accessible names; UsageExplorer first combobox = Method; `<td>SUCCESS</td>`; RouteDetails exact `route-abc` / `http://svc/my`; RequestDetails `Event details`, `200`, `GET`, `/api/one`, `e1`; e2e text contracts (`Sign in`, `Gatekeeper`, `.topbar__username`/`.topbar__role`, `Tenant summary`, `Platform summary (aggregated from organization analytics)`, `Event <id>`, exact service names, `.service-card__body .pill-success` ×3, `Database`, `Route breakdown`, `Status codes`, `.traffic-list`, `.metric-card__value` numeric, `Usage Explorer` + Route ID `.form-field`, `No usage data`, `Clear filters`, single `Sign out`).

## 8. Build, typecheck, and test results

| Command | Result |
| --- | --- |
| `npx tsc --noEmit` | Pass (exit 0, no diagnostics) |
| `npm run build` | Pass — `tsc -p tsconfig.app.json --noEmit && vite build`; 2504 modules; `dist/index.html` 0.45 kB, CSS 61.63 kB (gzip 11.37 kB), JS 1,034.49 kB (gzip 306.25 kB). Only Vite's advisory chunk-size warning (>500 kB), no build errors. |
| `npm run test` | Pass — 10 files / 45 tests passed (Vitest, 36.25s). |
| `node docs/design-reconstruction/tools/capture.mjs` | Pass — 9 desktop + 11 responsive screenshots regenerated; `tools/geometry.json` written. |
| `node docs/design-reconstruction/tools/functional-qa.mjs` | Pass — 12/12 browser functional checks. |
| `python docs/design-reconstruction/tools/make_comparisons.py` | Pass — 9 side-by-side sheets, 9 diff maps, `comparison-metrics.json`. |

Note: Playwright's bundled Chromium executable is not installed in this environment, so capture/browser tools use the system Chrome at `C:/Program Files/Google/Chrome/Application/chrome.exe` (Playwright config already defaults to `channel: 'chrome'` for e2e). No live backend services were running, so visual captures and browser QA used deterministic API route mocks with the exact response shapes expected by the frontend; unit tests cover API-client and page contracts independently.

## 9. Remaining mismatches and intentional deviations

1. **Route form extra fields (largest visual deviation):** production requires route ID, target path prefix, rate limit, timeout, idempotency/active toggles, allowed methods, and header rules that the design-only mockup omits; the left form card is therefore 885px tall vs ~628px in the reference. Right-hand card height/action placement still matches the mockup.
2. **Usage Explorer filter count:** five supported filters (including Rate limited) vs four mockup fields; each field is ~225px wide instead of ~259px, keeping card height (117 vs 118px) and table position (y391) accurate.
3. **Request details density:** real backend fields add rows and a secondary metadata grid, making cards 502px tall vs 463px in the mockup; status/event values differ from illustrative sample data.
4. **Analytics Overview filters/cards:** illustrative mockup filter controls without backend support are omitted rather than faked; function-specific Route breakdown and Status codes cards sit below the first viewport to preserve required functionality/tests.
5. **Sign-in contract label:** `Username` is required by the backend login contract and replaces the mockup's illustrative `Email address`; truthful session badge/footer copy replaces design-preview labels.
6. **Services metadata:** compact health details (Service, App status, Database, Last checked) are real functionality not shown in the mockup's illustrative right-hand metadata; card height remains 166px and service names/ports/slugs are real configured modules.
7. **Truthful shell/copy adaptations:** topbar search placeholder is `Search routes...` (navigates to `/routes?q=…`) rather than implying global search; the bell is a functional link to Services with no fake notification dot; page badges reflect real scope/state (`Tenant summary`, `Route registry`, `Event record`, `Source-configured`) instead of `DESIGN PREVIEW` / `SAMPLE DATA`.
8. **Data-driven pixel delta:** comparison sheets intentionally show real-shaped mocked API data and actual session identity against the mockup's static sample data, so mean absolute pixel deltas (4.45–8.32/255; 3.50–6.82% pixels differing >24 delta) mostly reflect text/value differences rather than layout drift. Geometry of all major shells, cards, grids, tables, and controls matches targets within roughly 0–4px except documented functional additions.
9. **E2E suite not executed against a live stack:** existing Playwright e2e requires services on port 8088/backend; it was not run in this environment. Equivalent end-to-end user flows were exercised via the mocked-API browser QA script and unit/component suite.
10. **Production bundle chunk warning:** Vite reports the main JS chunk >500 kB (Recharts + React stack). This is a pre-existing advisory, not a build failure; code splitting was out of scope for this visual reconstruction task.

## 10. Conclusion

All 9 screens and the shared shell were reconstructed against the extracted 1600×1000 mockups with a unified token system and shared component library; desktop geometry, palette, typography, radii, and responsive breakpoints match the specification, with documented intentional deviations for real backend functionality and truthful copy. TypeScript typecheck, production build, 45 unit/component tests, 12 browser functional flows, 20 screenshots (desktop + responsive), 9 side-by-side comparisons, and 9 difference maps are complete and stored under `frontend/docs/`.
