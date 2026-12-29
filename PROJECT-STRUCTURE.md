# Project structure

## Frontend

- `src/main.jsx` starts the application and selects the page for each URL.
- `src/pages/` contains the landing, login and order status pages.
- `src/admin/` contains admin screens. `extras/` contains reports, audit, notifications and subscription payment screens.
- `src/OwnerWorkspace.jsx` provides the owner layout and navigation. `src/owner/` contains the individual owner modules.
- `src/customer/` contains the customer order page, upload cards and payment dialog.
- `src/MasterImageTools.jsx` provides the Master Module navigation.
- `src/MasterExtraTools.jsx` selects additional tools from `src/tools/`.
- `src/document-tools/` contains document editing components.
- `src/shared/` contains shared layout and display helpers.
- `src/style.css` loads styles in their original cascade order from `src/styles/`. Master tool styles are in `src/master-image-tools.css`.

## Backend

- `server/index.js` starts the server and registers the routes.
- `server/routes/` contains the extracted admin and owner business routes.
- `server/models.js` exports the models defined in `server/models/`.
- `print-agent/` contains the Windows print agent and its setup instructions.

## Commands

- `npm run dev` starts the frontend and backend for development.
- `npm run build` creates the production frontend build.
- `npm run server` starts the backend.
