# GrowthAI smoke test report

Date: 2026-12-25

## Checks completed

| Area | Check | Result |
| --- | --- | --- |
| Production build | `npm run build` | PASS |
| Server syntax | `node --check server/index.js` | PASS |
| Dependency audit | `npm audit --omit=dev --audit-level=high` | PASS — 0 production vulnerabilities reported |
| API health | `GET /api/health` | PASS — 200 |
| Public plans | `GET /api/public/plans` | PASS — 200 |
| Public shop details | `GET /api/shops/cedar-ink` | PASS — 200 |
| Admin overview access control | `GET /api/admin/overview` without a session | PASS — 401 |
| Admin audit access control | `GET /api/admin/audit` without a session | PASS — 401 |
| Owner summary access control | `GET /api/owner/summary` without a session | PASS — 401 |
| Login page | Opened in Chrome | PASS — sign-in/create-account controls show; demo credentials are no longer displayed |
| Owner dashboard subscription warnings | Build after adding near-renewal and low-page alerts | PASS — build succeeds; visual state with a near-limit subscription was not available |
| Backend startup | Restarted API against existing MongoDB shop data | PASS — API listens on port 4017 |
| Demo admin login | Local demo admin credentials | PASS — authenticated as admin |
| Admin customer records | `GET /api/admin/customer-records?page=1&limit=10` with admin session | PASS — paginated records returned |
| Customer orders UI | Opened `/admin?tab=customers` in Chrome | PASS — SRN/job search, active/archive switch, order table, and pagination visible |
| Archive action input validation | Shop, plan, and customer-order archive endpoints with invalid request bodies | PASS — all returned 400 without changing records |
| Vite client route | `GET /src/main.jsx` | PASS — 200 |

## Fixes made

- Removed the demo sign-in credential block from the login screen.
- Removed eight unused Lucide icon imports from `src/main.jsx` (`ArrowLeft`, `BookOpen`, `CheckCircle2`, `Clock3`, `Cog`, `FileImage`, `Home`, and `ShoppingBag`).
- Checked project files and imports; no clearly orphaned source files were found, so no application or print-agent files were deleted.
- Added owner dashboard alerts for subscription renewal and low remaining pages. The low-page alert triggers at 10% remaining, bounded to a threshold of 10–50 pages, and at zero pages. Unlimited plans do not show a low-page alert.
- Fixed demo database seeding to reuse an existing `cedar-ink` shop instead of failing with a duplicate slug. The backend now starts and the seeded demo admin can sign in.
- Added admin plan archive/restore. Archived plans are excluded from public plan offers and new shop plan selection; shops already on a plan keep their current subscription terms.
- Added shop archive/restore while keeping shop and audit history. Archived shops are suspended and hidden from public shop lookup.
- Added an admin Customer orders module with SRN/job-ref search, pagination, archive/restore, and an audit entry. Pending or printing orders cannot be archived; archived jobs are hidden from the owner dashboard and print agent queue.

## Verified behavior

- Owner and admin API routes returned 401 without a session. This was verified in the smoke check; it is not listed as a new code fix from this pass.
- The current client compiles into a production build after the owner dashboard alert and admin archive changes; the API starts successfully after the seed fix.

## Not verified in this pass

I did not execute archive/restore mutations, change subscriptions, create or suspend a shop, submit a customer payment, request cash approval, or send a print job. Archive endpoint validation and the customer records read path were checked, but the new buttons were not clicked against live records. Those actions can write to the connected database, trigger payment flows, or print pages.

No full automated UI test suite is configured in `package.json`; this report records the build, browser smoke check, API checks, syntax check, and dependency audit above. A successful build or HTTP response does not prove every module button works end to end.

## Admin platform features added and checked

| Area | Check | Result |
| --- | --- | --- |
| Shop directory agent status | Opened `/admin?tab=shops` | PASS — shop SRN, online/offline state, and last heartbeat shown |
| Shop detail page | Opened `/admin?tab=shop&shop=<shop-id>` | PASS — owner contact, plan, renewal, used/remaining pages, agent, pending jobs, subscription history, and audit events shown |
| Subscription status and usage API | `GET /api/admin/shops/:id/detail` with admin session | PASS — current cycle usage and remaining pages returned; history fallback included |
| Date-range platform reports | `GET /api/admin/reports?from=...&to=...` with admin session | PASS — totals and shop rows returned (12 orders, 2 completed pages, ₹759 paid revenue, 0 failed jobs in current demo range) |
| Reports page | Opened `/admin?tab=reports` in Chrome | PASS — date controls, totals, shop table, and Export CSV control visible |
| Audit filters | `GET /api/admin/audit` with shop, action, date, and pagination filters | PASS — matching filtered events returned |
| Admin notifications data | `GET /api/admin/overview` with admin session | PASS — attention jobs returned for notification counts |
| Server and production build | `node --check server/index.js`, `node --check print-agent/agent.js`, `npm run build` | PASS |

## Limits of this check

The demo print agent was paired but did not send a heartbeat during this check, so the UI correctly reported it offline and no printer inventory was available. Live online/offline transitions require the shop computer to run the updated agent. The CSV export button was verified in the rendered page but was not clicked, and no subscription, print, or account mutations were performed in this pass.

## Customer page features added

- Added a customer upload page with SRN, per-file upload progress and cancel, duplicate-file warning, remove controls, supported-file guidance, and the existing 200 MB per-file / 8-file limits.
- Added a PDF page preview carousel and page-range selection (for example `1-4, 7`). Selected pages now flow through server-side quote and checkout page counts; invalid or out-of-range page selections return 400.
- Added paper size, color, single/double-sided, portrait/landscape, and copy controls. Quotes update with page selection and print settings and show service fee and tax separately.
- Added an order-review step, online/cash choice, cash-approval explanation, online QR handoff when configured, and an order tracking link after checkout.
- Added responsive customer layout, keyboard focus styles, accessible input labels/status messages, theme toggle, and shop pickup/contact details.

| Check | Result |
| --- | --- |
| Production build after customer page | PASS — PDF.js preview code is split into a lazy client chunk |
| Server syntax | PASS |
| Customer UI smoke check | PASS — SRN, upload, print options, payment, price summary, and pickup sections visible in Chrome |
| Quote selected-page calculation | PASS — selected pages 2, 5, 8 × 3 copies returned 9 pages and ₹18 in the demo shop |
| Invalid selected-page validation | PASS — out-of-range page selection returned 400 |

Online payment still follows the existing development/test payment adapter unless a live provider is configured. I did not upload a real customer file, submit a payment/cash request, or trigger a print job in this check.
