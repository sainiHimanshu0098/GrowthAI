# Growth Ai bug-fix report

Date: 2026-12-25

## Fixed

- Customer-selected PDF page ranges are persisted with each order and passed to the Windows print agent, which now sends the requested pages to the printer.
- Online checkout in the test adapter is marked as unpaid and held for payment. The agent only claims owner-approved cash jobs or verified online jobs from a configured payment provider; test-mode orders cannot trigger printing.
- Customer pages now receive the selected design class, and the owner workspace loads the current design and seasonal theme from the server, including changes made from another tab/device.
- Owner customer-page links and the owner header use the signed-in shop's slug and name.
- Plan edits now update matching shops' subscription terms, reset the renewal cycle when the plan duration changes, and append subscription history entries.
- Admin quick search now searches customer orders across stored records, links shops to their detail view, and links orders to the matching filtered order list.
- Cash notifications now say that approval belongs to the shop owner instead of implying an admin can approve them.
- Word documents with no reliable page-count metadata are rejected with a clear request to upload as PDF, avoiding a false one-page quote. PDF page counts remain exact.
- The owner dashboard label now matches the pages-today metric. Printer settings no longer claim a manual enabled toggle means the printer is connected.
- Customer paper selection falls back to the shop's first configured paper size when A4 is unavailable.

## Still needs configuration

- Email OTP requires working SMTP credentials and sender settings. This code change cannot supply credentials for an email provider.
- Live online payment is not configured. In test mode online orders are now held and clearly marked unpaid; use the cash request flow or configure a payment provider before accepting online payments.
- Word page counting is intentionally fail-closed when page metadata is missing. Upload those files as PDF for an exact count.

## Verification

- `npm run build` passed.
- `node --check server/index.js`, `node --check server/models.js`, and `node --check print-agent/agent.js` passed.
- Read-only HTTP smoke checks through the running Vite proxy passed: `/api/health`, public shop metadata, and plans returned successfully; anonymous `/api/admin/overview` was denied as expected.
- No database records were changed and no physical printer was triggered.
