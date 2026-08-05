# PasswordProtect

A local-first password vault built with React, TypeScript, and Vite.

This app stores encrypted secrets in the browser using IndexedDB, supports vault setup and unlock flows, and provides backup export/import for recovery.

## Features

- Secure local vault with unlock/setup screen
- Encrypted secrets and secret categories
- Search, filter, add, edit, and delete vault entries
- Backup export and import support
- PWA-ready with service worker registration
- Uses browser storage; no server or cloud backend required

## Tech stack

- React 19
- TypeScript 6
- Vite 8
- IDB for IndexedDB access
- `vite-plugin-pwa` for PWA support
- Oxlint for linting

## Getting started

Install dependencies:

```bash
npm install
```

Run the development server:

```bash
npm run dev
```

Build for production:

```bash
npm run build
```

Preview a production build:

```bash
npm run preview
```

Start the app in PWA preview mode:

```bash
npm run pwa
```

## Project structure

- `src/` — application source code
- `src/components/` — UI components and vault screens
- `src/crypto/` — encryption and vault crypto logic
- `src/db/` — IndexedDB vault persistence
- `src/hooks/` — custom React hooks
- `src/security/` — clipboard and security helpers
- `src/utils/` — formatting and utility helpers
- `public/` — static public assets

## Notes

- The app is designed for local use only and does not send data to any server.
- Vault data is stored in the browser. Back up your vault regularly using export/import.
- `package.json` includes scripts for development, build, preview, lint, and PWA.

## Scripts

- `npm run dev` — start Vite development server
- `npm run build` — compile TypeScript and build production assets
- `npm run preview` — preview the production build locally
- `npm run pwa` — build and preview with PWA host enabled
- `npm run lint` — run Oxlint

## License

This repository is private and unlicensed by default. Add a license file if you plan to publish it.
