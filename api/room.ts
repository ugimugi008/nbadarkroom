// Single endpoint for online rooms.
//   GET  /api/room?code=ABC123&since=7   -> { room, version, side } or { unchanged: true }
//   POST /api/room  { op: 'create' | 'join' | 'action' | 'leave', ... }
// Players are identified by a random token their browser keeps (x-player-token header).
import {
  RuleError,
  applyAction,
  buildNewRoom,
  generateRoomCode,
  isValidToken,
  joinRoom,
  normalizeRoomCode,
  sideForToken,
  type RoomAction,
  type StoredRoom,
} from './_lib/rules.js';
import { getStore, type RoomStore } from './_lib/store.js';

const MAX_BODY_BYTES = 256 * 1024;

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

function view(rec: StoredRoom, version: number, token: string) {
  return { room: rec.room, version, side: sideForToken(rec, token) };
}

function requireCode(raw: unknown): string {
  const code = normalizeRoomCode(raw);
  if (!/^[A-Z0-9]{6}$/.test(code)) throw new RuleError('Room code must be 6 letters or numbers.', 400);
  return code;
}

/** Load → change → save, retrying if the other player saved in between. */
async function mutate(
  store: RoomStore,
  code: string,
  change: (rec: StoredRoom) => StoredRoom | null
) {
  for (let attempt = 0; attempt < 6; attempt++) {
    const loaded = await store.load(code);
    if (!loaded) throw new RuleError(`No active room found for code ${code}.`, 404);
    const next = change(loaded.rec);
    if (!next) return { rec: loaded.rec, version: loaded.version };
    if (await store.compareAndSet(code, loaded.version, next)) {
      return { rec: next, version: loaded.version + 1 };
    }
  }
  throw new RuleError('The room is busy, please try again.', 503);
}

async function handleGet(store: RoomStore, url: URL, token: string) {
  const code = requireCode(url.searchParams.get('code'));
  const since = Number(url.searchParams.get('since'));
  if (Number.isFinite(since) && since > 0) {
    const v = await store.getVersion(code);
    if (v === null) throw new RuleError('This room has closed.', 404);
    if (v === since) return json({ unchanged: true, version: v });
  }
  const loaded = await store.load(code);
  if (!loaded) throw new RuleError('This room has closed.', 404);
  if (!sideForToken(loaded.rec, token)) throw new RuleError('You are not in this room.', 403);
  return json(view(loaded.rec, loaded.version, token));
}

async function handlePost(store: RoomStore, req: Request, token: string) {
  const text = await req.text();
  if (text.length > MAX_BODY_BYTES) throw new RuleError('Request too large.', 413);
  let body: Record<string, unknown>;
  try {
    body = JSON.parse(text);
  } catch {
    throw new RuleError('Invalid JSON.', 400);
  }

  switch (body.op) {
    case 'create': {
      for (let attempt = 0; attempt < 8; attempt++) {
        const code = generateRoomCode();
        const rec = buildNewRoom(code, token, body.name, body.roundPacks, body.simSeed);
        if (await store.create(code, rec)) return json(view(rec, 1, token));
      }
      throw new RuleError('Could not allocate a room code, please try again.', 503);
    }
    case 'join': {
      const code = requireCode(body.code);
      const { rec, version } = await mutate(store, code, (r) => joinRoom(r, token, body.name));
      return json(view(rec, version, token));
    }
    case 'action': {
      const code = requireCode(body.code);
      const { rec, version } = await mutate(store, code, (r) => {
        const side = sideForToken(r, token);
        if (!side) throw new RuleError('You are not in this room.', 403);
        const room = applyAction(r.room, side, body.action as RoomAction);
        return room ? { ...r, room } : null;
      });
      return json(view(rec, version, token));
    }
    case 'leave': {
      // Host cancelling a room nobody has joined yet deletes it.
      const code = requireCode(body.code);
      const loaded = await store.load(code);
      if (loaded && loaded.rec.hostToken === token && loaded.rec.room.status === 'waiting') {
        await store.remove(code);
      }
      return json({ ok: true });
    }
    default:
      throw new RuleError('Unknown operation.', 400);
  }
}

export default {
  async fetch(req: Request): Promise<Response> {
    try {
      const token = req.headers.get('x-player-token');
      if (!isValidToken(token)) throw new RuleError('Missing player id.', 400);
      const store = getStore();
      if (req.method === 'GET') return await handleGet(store, new URL(req.url), token);
      if (req.method === 'POST') return await handlePost(store, req, token);
      return json({ error: 'Method not allowed.' }, 405);
    } catch (err) {
      if (err instanceof RuleError) return json({ error: err.message }, err.status);
      console.error(err);
      return json({ error: err instanceof Error ? err.message : 'Server error.' }, 500);
    }
  },
};
