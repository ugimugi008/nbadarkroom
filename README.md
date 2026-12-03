# Blacktop Blind Draft

A 2-player NBA mystery draft and streetball blacktop simulation across official 1946–present NBA player-seasons.

- **Solo vs CPU** runs entirely in the browser.
- **Online room code**: one player creates a room and sends the 6-character code (or invite link) to a friend. No accounts or sign-in. Rooms live in Upstash Redis via a single Vercel function (`api/room.ts`), which checks every move, and expire 6 hours after the last move.

## Run locally

```bash
bun install      # or: npm install
bun run dev      # http://localhost:3000
```

Locally, online rooms are kept in memory, so you can test with two browser windows without any setup.

## Deploy (Vercel + Upstash)

1. Import this repo at vercel.com/new (framework **Vite** is detected; no settings to change) and deploy.
2. In the Vercel project: **Storage → Create / Connect → Upstash for Redis**. Pick the **Free** plan and the **Frankfurt (eu-central-1)** region, then connect it to the project. This adds the `KV_REST_API_URL` / `KV_REST_API_TOKEN` (or `UPSTASH_REDIS_REST_*`) environment variables.
3. **Redeploy** (Deployments → ⋯ → Redeploy) so the function picks up the new variables.

The API function runs in Frankfurt (`fra1`, set in `vercel.json`) next to the database. The site itself is served from Vercel's global CDN.

## How online rooms work

- Each browser gets a random private player id (stored in localStorage). It is sent as `x-player-token` and never shown to the other player.
- `GET /api/room?code=…&since=<version>` polls for changes about once a second.
- `POST /api/room` with `op: create | join | action | leave`. Moves (`pick`, `reveal`, `advance`, `react`) are validated by `api/_lib/rules.ts`. Saves are compare-and-set, so simultaneous clicks never corrupt a room.
- Refreshing the page puts you back in your room.
