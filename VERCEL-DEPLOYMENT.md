# Deploy GrowthAI on Vercel

The repository root contains both the Vite frontend and Express API. Import the
same GitHub repository as **one** Vercel project. The Vite build goes to `dist`;
`api/[...path].js` exposes the Express application under `/api/*`.

## Project settings

- Root Directory: repository root
- Framework Preset: Vite
- Install Command: `npm ci`
- Build Command: `npm run build`
- Output Directory: `dist`
- Node.js: 24.x (also set in package.json)

## Runtime environment

Add the existing production values to the Vercel project's Environment Variables:

- `MONGODB_URI` — a reachable MongoDB database, such as Atlas
- `SESSION_SECRET` — the application's required production value
- `APP_ORIGIN` and `PUBLIC_APP_URL` — the deployed HTTPS origin, for example
  `https://your-project.vercel.app`
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`,
  `SMTP_FROM` if email delivery is used
- Existing payment settings such as `PAYMENT_MODE`, `SUBSCRIPTION_UPI_ID`
  and `SUBSCRIPTION_UPI_NAME` if applicable

Use a database containing the application's existing accounts and plans.
Production does not create demo accounts. A new empty database needs application
data provisioned before users can sign in. Local `.env` files are not deployed.

## Files and printing

Vercel functions have a temporary filesystem. In the hosted runtime, uploads
and QR images are persisted in the `deployment_files` MongoDB collection.
Customer files expire after one hour. Existing local-disk QR images must be
uploaded again after moving to the hosted runtime.

The default Vercel request limit is 4.5 MB. The hosted customer upload flow
sends files individually and limits each file to 4 MiB. Local development
retains the existing larger limit. Larger hosted uploads would require a
separate direct-to-object-storage integration.

The Windows print agent stays on the shop PC. Its existing configuration must
point to the deployed API origin. Vercel cannot access the shop's physical
printer directly.

## Check the deployment

After deploying, open `/api/health` on the deployment URL. It should return
`{"status":"ok"}`. Then open the site and a nested application route, and
check an upload and the shop's QR image with the deployed database.

Official references

- https://vercel.com/docs/frameworks/frontend/vite
- https://vercel.com/docs/functions/limitations
- https://vercel.com/docs/functions/runtimes
