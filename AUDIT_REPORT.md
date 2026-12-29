# Growth Ai button and workflow audit

Date: 2026-12-25

Scope: read-only audit of customer, owner, and admin flows. No application code or database records were changed during this audit.

## Results

### Confirmed bugs and blockers

| # | Severity | Area | Finding |
|---|---|---|---|
| 1 | High | Customer → print agent | Selected PDF page ranges are used for the quote and stored page count, but the original full file is sent to the agent. The agent prints that full file, so a 4-page selection from a 93-page PDF can be charged as 4 pages but print all 93. `server/index.js:721-735`, `print-agent/agent.js:127-145`. |
| 2 | High | Online checkout → print agent | With the current `PAYMENT_MODE=test` and no shop QR, checkout records online orders as paid, verified, and queued. The agent claim endpoint accepts paid/verified jobs, so a paired agent can print a test-mode order without a real payment. This also conflicts with the agent README's statement that test-mode orders are not eligible for automatic printing. `server/index.js:788-822`, `server/index.js:991-1040`. |
| 3 | High | Admin themes → customer page | The admin design control saves a design and CSS has customer design selectors, but `CustomerPage` never puts a `design-*` class on its root. The selected layout therefore cannot apply to the customer page. `src/main.jsx:35`, `src/CustomerPage.jsx:124`, `src/style.css:6369-6433`. |
| 4 | Medium | Owner dashboard → customer page | The owner dashboard's Customer page button always opens `/shop/cedar-ink`; it will open the wrong shop for any other owner. The top bar also displays the fixed label “Cedar & Ink”. `src/OwnerWorkspace.jsx:65-66`. |
| 5 | Medium | Admin plan edit | Editing a plan updates the plan period, price, and page limit for shops using it, but leaves their existing `renewal` and `subscriptionStartedAt` unchanged and does not append a subscription history entry. The owner can see the new duration alongside the old renewal date. `server/index.js:2060-2100`. |
| 6 | Medium | Admin quick search | Job search only searches the overview's current-day job list. Selecting either a shop or a job result sends the admin to the Shops list, not the matching shop details or customer order. `src/main.jsx:22-25`, `server/index.js:1700-1725`. |
| 7 | Medium | Admin notifications | A cash-approval notification links to the admin Shops module, where there is no approve/decline action; cash approvals are available in the shop owner's dashboard. `src/AdminExtras.jsx:100-112`, `src/OwnerWorkspace.jsx:85`. |
| 8 | Medium | Owner/admin account | Email OTP cannot currently be sent because `.env` has no `SMTP_HOST` or `SMTP_FROM`; the send-code API returns 503. Password changes that require OTP are blocked until SMTP is configured. `server/index.js:1456-1464`. |
| 9 | Medium | Customer file page count | DOC files always fall back to 1 page. DOCX counts only when `docProps/app.xml` contains a `<Pages>` value, which can be missing or stale. Page quotes and subscription checks can therefore be wrong for some Word files. `server/index.js:596-610`. |
| 10 | Low | Owner dashboard stats | The “Pages printed” card is fed `pagesToday` but labels it “Across all jobs”; the label and metric scope disagree. `src/OwnerWorkspace.jsx:72`, `server/index.js:923-950`. |
| 11 | Low | Owner printer status | “Set active” only changes a saved manual status, but the UI labels it “Connected”. Actual agent connectivity is separately based on heartbeat, so the owner can see a printer called connected when no agent has connected. `src/OwnerWorkspace.jsx:96`, `server/index.js:991-1010`. |
| 12 | Low | Customer print options | Paper size starts at A4 even when the shop's configured list does not include A4. The customer can be quoted with the first available rate while the summary still says A4. `src/CustomerPage.jsx:26`, `src/CustomerPage.jsx:120-125`. |

## Checks performed

- Opened the owner dashboard, printer setup, page management, payment settings, and customer upload page in Chrome. The pages rendered and navigation worked.
- Customer upload page displayed an SRN, print options, payment choices, pickup information, and a disabled Review order button while no file was selected.
- Read-only API smoke checks: public plans/shop, admin overview/jobs/settings/customer-page/theme/reports/audit/customer records/shop detail, and owner summary returned 200. Anonymous admin and owner API requests returned 401.
- Existing production build check passed during the preceding session after the session-refresh change.
- Reviewed button handlers for shop creation/status/archive, plans, themes, customer page content, reports/export, audit filters, printer config, profile, account OTP, cash approval, upload, quote, checkout, and job status updates.

## Not fully exercised

I did not submit uploads, checkout/payment, cash approval, printer jobs, or database-changing admin actions. Those could add or change live MongoDB records, alter shop settings, or trigger physical printing. Admin screens were inspected through source and authenticated read-only API calls; the open Chrome session was signed in as an owner, so I did not submit admin credentials or change the browser account.

There is no automated UI test suite in `package.json`. This is a code and smoke audit, not a claim that every button has been clicked end to end.
