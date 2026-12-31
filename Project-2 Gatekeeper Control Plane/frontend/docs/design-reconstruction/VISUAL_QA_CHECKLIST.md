# Gatekeeper Frontend Visual QA Checklist

Reference source of truth: `docs/design-reconstruction/references/pdf-mockups/*.png` (extracted at 1600×1000 from pages 7–15 of `Gatekeeper_Frontend_Screen_Design_Specification.pdf`).
Implementation captures: `docs/design-reconstruction/actual/0X-*.png` (1600×1000, Chromium via Playwright with mocked backend APIs so real layouts/data states render without a live backend).
Comparison sheets: `docs/design-reconstruction/comparisons/*-side-by-side.png`.
Difference maps: `docs/design-reconstruction/diffs/*-diff.png`.
Measured geometry: `docs/design-reconstruction/tools/geometry.json`.
Pixel delta metrics: `docs/design-reconstruction/tools/comparison-metrics.json`.

Difference maps use illustrative reference content (sample values, `DESIGN PREVIEW` / `SAMPLE DATA` labels, design-only controls) on the left and real backend-shaped data/session labels on the right. Those intentional copy/data differences contribute to the pixel delta even where layout, palette, typography, radii, and component geometry match. The checklist below separates layout fidelity from intentional functional differences.

## Global shell & design system

| Check | Result | Evidence / note |
| --- | --- | --- |
| Canvas / surface / text / border / semantic colors match spec tokens | Pass | `src/styles/tokens.css`; `#F4F6FB`, `#FFFFFF`, `#18243B`, `#6B7890`, `#E3E8F1`, `#6558E8`, `#377AE6`, `#24976D`, `#CE8B2C`, `#D75B64` |
| Inter variable font self-hosted, no remote font dependency | Pass | `public/fonts/inter-latin-variable.woff2` referenced from `base.css` |
| Spacing scale 4/8/12/16/24/32 and radii 8/12/16–18 | Pass | `tokens.css`, `components.css`, `components2.css` |
| Persistent sidebar 260px and topbar 92px at ≥1280 | Pass | Actual captures; sidebar border at x259–260, topbar border at y91–92 |
| Content column x300–1550 (padding 40/50) at 1600×1000 | Pass | `.page-header` x300 y126 w1250 on all 9 desktop captures |
| No fake decorative controls | Pass | Topbar search navigates to `/routes?q=…`; bell links to `/services`; scope/role pills reflect real session; no fake red notification dot |
| Focus rings, semantic headings/labels, reduced-motion support | Pass | Shared components and `base.css` (`prefers-reduced-motion`); charts include sr-only text alternative |
| Status communicated by text + color | Pass | `StatusPill`, outcome pills, health pills retain text labels |
| Loading skeletons, empty states, errors (401/403/404/409/5xx), stale/unavailable states preserved | Pass | Unit tests + functional QA (empty usage, request 404, route load states, service refresh) |
| Tables usable on narrow screens | Pass | Horizontal scroll wrapper at <900 (`min-width: 720px` table), verified at 390 |

## Per-screen checklist

### 01 — Sign in (`01-sign-in.png`)

- Reference: dark inset brand panel x35–770 y35–965, 50px logo tile at (84,84), headline, network illustration, right white card x865–1505 y171–830.
- Actual geometry: `.sign-in-brand` x35 y35 w735 h930; `.sign-in-card` x865 y171 w640 h659.
- [x] Brand panel color `#242B52`, rounded inset corners, logo tile and wordmark/tagline aligned as mockup.
- [x] Headline scale/wrap and support copy match mockup; illustration drawn in CSS/SVG, not bitmap mockup.
- [x] White card width/position/height, heading `Welcome back`, field labels, primary `Continue` button, and security footer copy aligned.
- [x] Uses `Username` label (backend contract, 3-argument style login contract preserved) instead of mockup's illustrative `Email address`.
- [x] Status: **minor differences** — deliberate `Username` contract label; session-safe badge `Secure access` vs illustrative `ILLUSTRATIVE`; footer label adapted to truthful auth copy.
- Side-by-side: `comparisons/01-sign-in-side-by-side.png` · Diff: `diffs/01-sign-in-diff.png`.
- Metric: mean absolute delta 8.32/255; 6.82% differing pixels (>24 delta), mostly brand copy/illustration/label text.

### 02 — Overview (`02-overview.png`)

- Reference: KPI row y250–438 (four cards ~290×188, gap 20), lower cards y466–850 (left activity x300–1034, right components x1054–1550).
- Actual geometry: `.metric-card` x300 y248 w298 h188; `.grid-overview` x300 y464 w1250 h384; activity w734, components w496.
- [x] Header region/badge y126; KPI icon tiles, labels, values, helpers, and semantic icon tints match.
- [x] Four-card row spacing and height match within a few px; lower two-column card geometry and heights match.
- [x] Activity chart/empty time-series state and component health list use real summary/health APIs.
- [x] Real tenant/platform data only; no PDF illustrative values shown as real data.
- [x] Status: **minor differences** — real dashboard values and labels differ from sample data; platform-mode aggregate copy differs by truthful scope.
- Side-by-side: `comparisons/02-overview-side-by-side.png` · Diff: `diffs/02-overview-diff.png`.
- Metric: mean absolute delta 6.03/255; 4.41% differing pixels.

### 03 — Route registry (`03-route-registry.png`)

- Reference: filter strip y246–329 h83; table card y356–871, header + rows ~78px.
- Actual geometry: `.filter-strip` x300 y248 w1250 h84; `.registry-card` x300 y358 w1250 h520; row height 79px.
- [x] Search/method/status/clear/New route strip single row at 1600 and 1280; card header/table columns/path link/method chips/status pill/action menu align.
- [x] Functional search, method/status filter, clear filters, row click to details, New route CTA, View/Edit/Activate/Deactivate/Delete menu with confirmation dialog.
- [x] Empty, loading, and failed-to-load states preserve test contracts (`Failed to load routes`, 403 permission copy).
- [x] Status: **minor differences** — actual route rows/sample values differ; menu dialog/toasts are functional additions required by CRUD; mockup illustrative "Last updated" data rendered from real timestamps.
- Side-by-side: `comparisons/03-route-registry-side-by-side.png` · Diff: `diffs/03-route-registry-diff.png`.
- Metric: mean absolute delta 4.45/255; 3.50% differing pixels.

### 04 — Route details (`04-route-details.png`)

- Reference: identity card y246–364 h118, tabs y390–451, lower cards y478–849 (left x300–1034, right x1054–1550).
- Actual geometry: `.identity-card` x300 y248 w1250 h118; `.tabs` x300 y392 w1250 h62; `.grid-details` x300 y480 w1250 h728 (tab content height depends on active tab/data).
- [x] Identity card icon/name/route key/status/Back/Edit actions; tabs (Configuration, Traffic, Change history) with ARIA tab semantics and keyboard focus.
- [x] Configuration summary/definitions/header rules/callout; Traffic tab role-aware/error/empty/list states; History versions/error/empty/list states.
- [x] Test contracts preserved (`route-abc`, upstream URL, tabs, Traffic list), real API data.
- [x] Status: **minor differences** — starting identity y within 2px; actual tab panel cards contain real API fields and timestamps; mockup right summary callout wording adapted to truthful versioning copy.
- Side-by-side: `comparisons/04-route-details-side-by-side.png` · Diff: `diffs/04-route-details-diff.png`.
- Metric: mean absolute delta 5.46/255; 3.58% differing pixels.

### 05 — Route form (`05-route-form.png`)

- Reference: left form card x301–1149 y246–874, right "Before saving" card x1176–1549 with note box y700–746 and buttons y780–832.
- Actual geometry: `.route-form-layout` x300 y248 w1250 h885; left card w851 h885; right `.before-saving-card` w375 h626 with action row y779–831; right card ends at y874 as in mockup.
- [x] Page header, two-column 851/375 split, 53px inputs with `#FBFCFE` background, grouped cards, method toggles, header-rule editor, right note box tinted `#F8F9FD`, Cancel/Save button row at mockup y-position.
- [x] Functional fields preserved: route ID (locked on edit), display name, public path, upstream target, target path prefix, rate limit, timeout, idempotency/active toggles, allowed methods, header rules; Zod validation + server error mapping.
- [x] Test contracts preserved: textbox order, sr-only `Create route`, button accessible name `Save`.
- [x] Status: **major content/layout difference (functional addition)** — the mockup is design-only with only three visible inputs and no route ID/prefix/rate/timeout/toggles/header rules; keeping the required backend fields makes the left card taller (885px vs mockup ~628px) than the reference. All visual tokens, field geometry, right card height/actions, and split columns align; extra field density is intentional and documented.
- Side-by-side: `comparisons/05-route-form-side-by-side.png` · Diff: `diffs/05-route-form-diff.png`.
- Metric: mean absolute delta 5.46/255; 4.31% differing pixels.

### 06 — Analytics overview (`06-analytics-overview.png`)

- Reference: filter strip y246–314 h68; KPIs y341–514 h173; lower cards y541–869 (left x300–1059, right x1081–1549).
- Actual geometry: `.analytics-filters` x300 y248 w1250 h69; `.metric-card` x300 y344 w298 h173; `.grid-analytics` x300 y545 w1250 h328; chart card x300 w759 h328.
- [x] Filter strip with functional Time range menu (button/listbox, presets + custom) and Granularity select; no dead filter controls.
- [x] KPI row height/padding matches mockup; Recharts line/area chart inside matching card height with line styling, responsive container, sr-only time-series alternative, no animation (`isAnimationActive={false}`).
- [x] Right card hosts response-group/status breakdown; Route breakdown and Status codes functional cards retained below the fold (test contracts) with real aggregates.
- [x] Platform-role mode shows aggregated metrics + explicit "time-series not available" empty state.
- [x] Status: **minor differences** — mockup's illustrative filter fields not supported by backend are omitted rather than faked; extra functional breakdown cards extend below the first viewport; chart data values/date labels are real.
- Side-by-side: `comparisons/06-analytics-overview-side-by-side.png` · Diff: `diffs/06-analytics-overview-diff.png`.
- Metric: mean absolute delta 6.84/255; 4.36% differing pixels.

### 07 — Usage explorer (`07-usage-explorer.png`)

- Reference: filter card y246–364 h118 with 4 fields ~259px; table card y391–874, rows ~66px.
- Actual geometry: `.usage-filter-card` x300 y248 w1250 h117; `.usage-table-card` x300 y391 w1250 h487; rows 66px.
- [x] Filter card height and table card start match within 1–2px; table header labels, status/outcome pills, time/eventId subtext, row click to request details.
- [x] Functional filters: Time range menu (presets/custom, default 24h), Route ID, Method, Response outcome, Rate limited; always-visible Clear filters; loading skeleton/empty/error states; test contract first combobox is Method.
- [x] Pagination Previous/Next + page information, URL/query state updates and loading/empty `No usage data`.
- [x] Status: **minor differences** — five functional filters (adds Rate limited supported by backend) vs mockup's four, making each field ~225px wide vs ~259px; all filters fit one row at desktop; values/rows are real API data.
- Side-by-side: `comparisons/07-usage-explorer-side-by-side.png` · Diff: `diffs/07-usage-explorer-diff.png`.
- Metric: mean absolute delta 4.75/255; 3.63% differing pixels.

### 08 — Request details (`08-request-details.png`)

- Reference: header/identity y246–359 h114; two cards y391–854 (left x301–1029, right x1051–1549).
- Actual geometry: `.identity-card--request` x300 y252 w1250 h114; `.grid-request` x300 y392 w1250 h502; left summary w734, right diagnostic w496.
- [x] Breadcrumb Workspace / Analytics / Usage explorer / Request details; `Usage explorer` back button + `Event record` badge; sr-only `Event details`; request identity card with event ID, status pill, caption.
- [x] Request summary definition rows (timestamp, method/path, route label, status, duration, response group, outcome) + secondary 3-column metadata (route ID, organization, config version, rate limiting); diagnostic context card with upstream response, correlation/trace, amber sensitive-payload callout; stretched equal card heights.
- [x] Real event fields; error states 404/403/401/400 and missing event ID with required copy; test contracts preserved.
- [x] Status: **minor differences** — card height 502px vs 463px (39px) because of additional real backend fields (rate-limit metadata, config version, outcome) in the left card; diagnostic card stretches to equal height; mockup status/sample event values differ from mocked real event.
- Side-by-side: `comparisons/08-request-details-side-by-side.png` · Diff: `diffs/08-request-details-diff.png`.
- Metric: mean absolute delta 5.73/255; 3.87% differing pixels.

### 09 — Services (`09-services.png`)

- Reference: three cards y251–417, 441–607, 631–797 (h166, gap 24), grid 66px icon tile / flexible title / 190px / 178px, amber callout y835–898.
- Actual geometry: `.service-card` x300 y252 w1250 h166 (card 1), `.service-card__main` h72, `.service-card__details` h41, `.services-callout` x300 y834 w1250 h63.
- [x] Breadcrumb Workspace / Services; H1 `Services`; subtitle; `Refresh all` + teal `Source-configured` badge.
- [x] Three semantic `article.service-card` entries with `.service-card__body`, 66px `#EFEDFF` icon tile, exact service names (styled ` Service` suffix), slugs, descriptions, port, health endpoint, status pill, per-card Refresh; success pill test contract (3).
- [x] Compact health details (`Service`, `App status`, `Database` with `Not reported` fallback, `Last checked`), loading skeletons, error alerts, refresh mutations via health endpoints.
- [x] Bottom amber `.callout--warning.services-callout` visible at mockup y-position.
- [x] Status: **minor differences** — health metadata row replaces mockup's illustrative secondary details while preserving the 166px card height; descriptions/ports/endpoints are real configured module metadata, not mockup sample text.
- Side-by-side: `comparisons/09-services-side-by-side.png` · Diff: `diffs/09-services-diff.png`.
- Metric: mean absolute delta 5.67/255; 4.40% differing pixels.

## Responsive verification

Captured with `docs/design-reconstruction/tools/capture.mjs` (viewport sizes in filenames):

| Breakpoint | Captures | Checks | Result |
| --- | --- | --- | --- |
| ≥1280 desktop (1600×1000) | 9 desktop captures | 260px sidebar, 92px topbar, two-column grids, KPI row, 1250px content column | Pass |
| 1280 compact desktop | `overview-1280.png`, `route-registry-1280.png` | Single-row route filter strip (search/fields/button shrunk via 1280–1439 media query); no horizontal page overflow; two-column cards intact | Pass |
| 900–1279 tablet/icon rail | `services-1024.png`, `route-form-1024.png` | 76px icon rail (labels hidden), wrapping 2-up KPI grid, stacked side panels/feature cards, no clipped content; drawer hamburger hidden at ≥900 since rail is available | Pass |
| 600–899 tablet/drawer | `overview-768.png`, `usage-explorer-768.png` | Drawer navigation trigger visible; KPI 2-up/wrapping; side panels stacked; filter grid wraps; usage table scrolls horizontally | Pass |
| <600 mobile | `sign-in-390.png`, `overview-390.png`, `route-registry-390.png`, `usage-explorer-390.png`, `services-390.png` | Single column; drawer navigation opens/closes and shows brand text below logo without overlap; stacked KPI cards/forms/service cards; tables scroll horizontally inside wrapper | Pass |

Accessibility spot checks included in browser QA: mobile drawer opens from `Open navigation menu`, closes after navigating; focusable sign-in/nav/buttons/selects; semantic headings; tab roles; sr-only chart alternative; no keyboard traps.

## Automated functional verification (Playwright + mocked APIs)

Script: `docs/design-reconstruction/tools/functional-qa.mjs` → results in `docs/design-reconstruction/tools/functional-qa-results.json`.

1. Unauthenticated protected route redirects to sign-in — PASS
2. Tenant login through in-memory auth contract (role/org/topbar identity, KPI loaded) — PASS
3. Sidebar navigation + route registry search/method/status/clear filters — PASS
4. Create route and POST persisted to management API — PASS
5. Edit route (route ID disabled), PUT persisted, detail tabs Configuration/Traffic/Change history — PASS
6. Analytics filters update tenant queries (time-range preset + granularity) — PASS
7. Usage explorer filters, pagination (Next/Previous), row navigation to request details — PASS
8. Usage explorer empty state `No usage data` — PASS
9. Request details 404 `Event not found.` state — PASS
10. Services health: 3 cards, 3 service health success pills, per-card refresh and Refresh all hit health endpoints — PASS
11. Mobile 390px drawer navigation opens, navigates, closes — PASS
12. Logout clears session and protected routes redirect to sign-in — PASS

Result: **12/12 passed**, 0 failed.

## Code quality gates

| Gate | Command | Result |
| --- | --- | --- |
| TypeScript | `npx tsc --noEmit` | Pass (exit 0) |
| Production build | `npm run build` | Pass (`dist/` built; only pre-existing Vite chunk-size warning) |
| Unit/component tests | `npm run test` | Pass — 10 files / 45 tests passed (36.25s) |
