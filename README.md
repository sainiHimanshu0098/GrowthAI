# Growth Ai — Smart Print & Scan (MERN)

A full-stack starting point for local print shops, eMitra centers, and customers. The app uses React + Vite, Express + Node, MongoDB + Mongoose, and private local disk storage for uploaded files.

## Run locally

Requirements: Node.js 20.19+ and MongoDB 7+ (local MongoDB or an Atlas connection string). If Docker is installed, start local MongoDB with `docker compose up -d mongodb`.

1. `.env` is already prepared for the available Atlas `Cluster0`. Replace `<db_password>` in `MONGODB_URI` with the password you chose for Atlas user `papertrailapp`. Keep the password private. The URI targets the separate `papertrail` database.
2. Install dependencies with `npm install`.
3. Start the API and frontend with `npm run dev`.
4. Open `http://localhost:5173`.

The API listens on port 4000 by default. Vite proxies `/api` and private upload requests to it. `npm run build` creates the production frontend bundle in `dist`. For a production deployment, serve the built frontend from a configured web server and run the API behind HTTPS.

## Demo accounts

The first API startup seeds a sample shop, plans, and two accounts if the database has no users:

| Role | Email | Password |
| --- | --- | --- |
| Shop owner | `owner@demo.com` | `print1234` |
| Platform admin | `admin@demo.com` | `print1234` |

Customer page: `http://localhost:5173/shop/cedar-ink`.

## Payments and printing

The default adapter is `PAYMENT_MODE=test`. It visibly labels the checkout as a development test payment, creates a paid job, and queues it once on the server. It does not charge money. There is no live payment provider adapter, provider webhook, printer integration, or malware scanner configured. Live mode returns an error until an actual server-side provider and verified callback/status check are implemented. Do not deploy the seeded demo credentials.

Shop owner login is session-based with an HTTP-only, same-site cookie and bcrypt password hashes. Admin routes check the role in the API. Shop job queries are scoped to the signed-in owner's shop. Customer status links use a random access token in addition to the job reference.

## Uploads and retention

Uploads are stored under `UPLOAD_DIR` outside Vite's public directory. The current upload validation enforces supported MIME types, an eight-file cap, and a per-file size limit. Files are never served from a public URL. Document page detection currently uses a one-page fallback; add a PDF/document processing worker and malware scanning before production use. Customer document uploads are stored privately and removed one hour after upload by a cleanup worker that runs every minute. The job record remains, with a deletion timestamp. Payment QR images are stored separately.

## MongoDB models and API

Mongoose models are in `server/models.js`: users, shops, print jobs, subscription plans, and audit entries. The API includes public shop lookup, upload, quote and test checkout; authenticated owner summary, job status, and settings; and admin overview, shop suspension/reactivation, plan creation, and audit listing. MongoDB also stores express sessions using `connect-mongo`.

Useful routes:

- `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- `GET /api/shops/:slug`
- `POST /api/public/:slug/upload`, `/quote`, `/checkout`
- `GET /api/public/status/:ref?token=...`
- `GET /api/owner/summary`, `PATCH /api/owner/jobs/:id`, `PATCH /api/owner/shop`
- `GET /api/admin/overview`, `PATCH /api/admin/shops/:id/status`, `POST /api/admin/plans`, `GET /api/admin/audit`

## Backups and deployment notes

Back up MongoDB with `mongodump --uri="$MONGODB_URI" --out ./backups/<date>` and restore with `mongorestore --uri="$MONGODB_URI" ./backups/<date>`. Back up private uploads separately or move them to encrypted private object storage with lifecycle expiration and short-lived signed downloads. Use HTTPS, secure session secrets, rate limiting, CSRF protections appropriate to the deployment, and production monitoring before handling real customer documents or payments.


## Email password verification

To send password-change codes, configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, and `SMTP_FROM` in your ignored `.env` file. Codes expire after 10 minutes and are stored only as hashes.

# GrowthAI
