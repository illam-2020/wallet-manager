# 💰 LKR Wallet Manager

A mobile-first, offline-capable wallet app that mirrors the **physical cash in your
pocket** using Sri Lankan Rupee denominations, tracks income/expenses, and splits
shared costs with friends.

## Features

- **Virtual pocket** — count of every LKR note & coin (1, 2, 5, 10 coins; 20, 50,
  100, 500, 1000, 2000, 5000 notes) with a live total.
- **Smart cash breakdown** — when you enter an income the notes you received are
  added straight to the pocket; for a cash expense the app finds the smallest
  over-payment using the notes you actually carry and adds the change back.
- **Transactions** — income & expense, categories, payment methods (cash / bank /
  card / online), notes, linked friend & occasion.
- **Split & settle** — friends, occasions (badminton, outings…), shared expenses,
  prepayments, per-friend balances, and one-tap settlement (cash-aware) with a
  WhatsApp reminder. Mark a split expense or prepayment as cash and the pocket is
  adjusted for you.
- **Analytics** — monthly income/expense trend, category breakdown, payment-method
  split, top occasions.
- **Offline-first** — everything lives in IndexedDB (Dexie) and works with no
  connection; a service worker caches the app shell.
- **Google Sheets sync** — optional. Connect your account and the app creates a
  private spreadsheet with 8 tabs and syncs every 30 seconds.
- **PIN lock** — protects the locally stored Google connection (PBKDF2 + AES-GCM).
- **Reset** — Settings → Data Management can wipe local data and keep the Google
  connection.

## Getting started

```bash
cd wallet-manager
npm install
npm run dev
```

Open http://localhost:5173.

### Build / preview

```bash
npm run build
npm run preview
```

## Enabling Google Sheets sync (optional)

1. In [Google Cloud Console](https://console.cloud.google.com/) create a project and
   enable the **Google Sheets API**.
2. Create an **OAuth 2.0 Client ID → Web application**.
3. Add `http://localhost:5173` (and your production URL) to *Authorized JavaScript
   origins*.
4. Copy `.env.example` → `.env` and paste your client ID:
   ```
   VITE_GOOGLE_CLIENT_ID=xxxxxxxx.apps.googleusercontent.com
   ```
5. In the app go to **Settings → Connect Google Account**, sign in, then set a PIN.

The app creates a spreadsheet named **LKR Wallet Manager** with these tabs:

| Tab | Purpose |
|-----|---------|
| Transactions | income / expenses (+ cash breakdown) |
| Friends | friend directory |
| Occasions | events / groups |
| OccasionExpenses | split expenses |
| Prepayments | early payments from friends |
| PocketInventory | current note/coin counts |
| Settings | sync metadata |
| SyncLog | audit trail |

### How sync works

- Writes go to IndexedDB first (instant UI) and are queued.
- Every 30s the queue is pushed to the sheet in batches and remote changes are
  pulled back.
- Conflicts resolve last-write-wins on `syncedAt`; deletes are soft (`deletedAt`).
- Device-local secrets (PIN hash/salt, encrypted tokens, spreadsheet id) never
  leave the device.

### How balances work

- A friend's balance is **negative when they owe you** and positive when you owe
  them.
- The per-occasion view is the raw split before settlements; the **Settle Up** tab
  nets confirmed cash/bank repayments, so that is the number that reflects reality.
- Settling in cash records a `Friend Repayment` transaction and moves the notes in
  your pocket automatically.

## Tech stack

React 18 · TypeScript · Vite · Tailwind CSS · Dexie (IndexedDB) · gapi (Google
Sheets) · Web Crypto · hand-rolled service worker.

## Project layout

```
src/
  components/   UI (dashboard, pocket, split, analytics, settings, ui primitives)
  hooks/        Dexie data hooks, Google auth, sync status, toasts
  lib/          db, denomination engine, sheets API, sync engine, crypto, split math
  types/        shared TypeScript types
```

## Notes

- Node 18+ is recommended. This project is pinned to Vite 4 so it also builds on
  Node 16.
- The PWA uses an inline `public/sw.js` service worker; icons are SVG
  (`public/icon.svg`, `public/favicon.svg`), so no binary icons are needed.
- The app treats cash as whole notes/coins; odd-cent amounts are rounded when
  working out a physical breakdown.
- Editing or deleting a cash transaction automatically reverses its pocket
  movement (change included) before applying any new values. Deleting asks for
  confirmation first. If notes were already re-spent, counts clamp at zero rather
  than going negative.
- If the Settings page shows an amber "Google sign-in is not configured" banner,
  add your OAuth client id to `.env` and restart the dev server.
