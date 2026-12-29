# Functional review

## Checks completed

- `npm run build` completed successfully.
- Opened the local landing page and inspected its visible content and navigation.
- Reviewed selected admin, owner and Master module component wiring.

## Findings

| Area | Finding | Evidence |
| --- | --- | --- |
| Admin settings | The settings tab renders an empty component. | `src/admin/AdminWorkspace.jsx:27` returns null. |
| Shared shell | Search and notification buttons do nothing when `adminMode` is false. | `src/shared/Shell.jsx` only dispatches events in admin mode. |
| Master tools | PDF Password and YouTube Title & Tag Helper display unavailable screens. | `src/tools/Unavailable.jsx`, `src/MasterExtraTools.jsx` |
| PDF to Word | Conversion exports extracted text; scanned pages and original layout are not preserved. | `src/tools/PdfToWord.jsx` |
| Build | OpenCV produces a roughly 15.6 MB uncompressed chunk. Vite also reports browser externalization warnings for fs and crypto. | Build output |

## Coverage limits

Authenticated owner/admin interactions, customer upload and payment completion, physical printing, and email delivery were not verified end to end. No production records were changed. The build does not establish that every button works.
