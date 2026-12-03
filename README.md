# Blacktop Blind Draft

A 2-player NBA mystery draft and streetball blacktop simulation across official 1946–present NBA player-seasons.

Static React + Vite app. Online rooms and Google sign-in run on Firebase (Firestore + Auth); there is no backend server.

## Run locally

```bash
bun install      # or: npm install
bun run dev      # http://localhost:3000
```

## Build

```bash
bun run build    # outputs to dist/
```

## Deploy (Vercel)

1. Import this repo in Vercel. Framework preset: **Vite** (auto-detected). Build command `vite build`, output `dist`. No environment variables are needed.
2. In the Firebase console for project `gen-lang-client-0393028964` → **Authentication → Settings → Authorized domains**, add your Vercel domain (e.g. `nbadarkroom.vercel.app`) or Google sign-in will fail with `auth/unauthorized-domain`.
3. Firestore security rules live in `firestore.rules`.

The Firebase web config in `firebase-applet-config.json` is a public client identifier, not a secret; access is controlled by the Firestore rules.
