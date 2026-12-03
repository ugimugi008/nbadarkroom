import { generateDraftPacks } from '../engine/packGenerator';
import type { DraftRoom, PlayerSide, RoundPickPair } from '../types/game';

// ---------- shared helpers (also used by solo mode / lobby) ----------

export function sanitizeDisplayName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').slice(0, 24);
}

export function normalizeRoomCode(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

export function buildEmptyPicks(): RoundPickPair[] {
  return Array.from({ length: 6 }, () => ({ hostCardIndex: null, guestCardIndex: null }));
}

// ---------- anonymous player identity (no sign-in) ----------

const TOKEN_KEY = 'nbadarkroom_player_id';
const ACTIVE_ROOM_KEY = 'nbadarkroom_active_room';
let memoryToken: string | null = null;

function randomToken(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function getPlayerToken(): string {
  try {
    let token = window.localStorage.getItem(TOKEN_KEY);
    if (!token) {
      token = randomToken();
      window.localStorage.setItem(TOKEN_KEY, token);
    }
    return token;
  } catch {
    memoryToken ??= randomToken();
    return memoryToken;
  }
}

export function rememberActiveRoom(code: string | null): void {
  try {
    if (code) window.localStorage.setItem(ACTIVE_ROOM_KEY, code);
    else window.localStorage.removeItem(ACTIVE_ROOM_KEY);
  } catch {
    // storage unavailable: resume-after-refresh just won't work
  }
}

export function getRememberedRoom(): string | null {
  try {
    return window.localStorage.getItem(ACTIVE_ROOM_KEY);
  } catch {
    return null;
  }
}

export function inviteLinkFor(code: string): string {
  return `${window.location.origin}/?room=${code}`;
}

// ---------- API calls ----------

export interface RoomSnapshot {
  room: DraftRoom;
  version: number;
  side: PlayerSide;
}

export class RoomGoneError extends Error {}

export type RoomAction =
  | { type: 'pick'; round: number; cardIndex: number }
  | { type: 'reveal'; round: number }
  | { type: 'advance'; round: number }
  | { type: 'react'; chip: string };

async function call<T>(method: 'GET' | 'POST', query: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/room${query}`, {
      method,
      headers: {
        'x-player-token': getPlayerToken(),
        ...(body ? { 'content-type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      cache: 'no-store',
    });
  } catch {
    throw new Error('Could not reach the game server. Check your connection.');
  }
  let data: Record<string, unknown> = {};
  try {
    data = await res.json();
  } catch {
    // non-JSON error page
  }
  if (!res.ok) {
    const message = typeof data.error === 'string' ? data.error : `Server error (${res.status}).`;
    if (res.status === 404) throw new RoomGoneError(message);
    throw new Error(message);
  }
  return data as T;
}

export function createOnlineRoom(hostName: string): Promise<RoomSnapshot> {
  const name = sanitizeDisplayName(hostName);
  if (!name) return Promise.reject(new Error('Enter your player name before creating a room.'));
  const packSeed = Math.floor(Math.random() * 1_000_000_000) + 1;
  const simSeed = Math.floor(Math.random() * 1_000_000_000) + 1;
  return call('POST', '', {
    op: 'create',
    name,
    roundPacks: generateDraftPacks(packSeed),
    simSeed,
  });
}

export function joinOnlineRoom(rawCode: string, guestName: string): Promise<RoomSnapshot> {
  const code = normalizeRoomCode(rawCode);
  const name = sanitizeDisplayName(guestName);
  if (!name) return Promise.reject(new Error('Enter your player name before joining a room.'));
  if (code.length !== 6) return Promise.reject(new Error('Room code must be 6 letters or numbers.'));
  return call('POST', '', { op: 'join', code, name });
}

export function sendRoomAction(code: string, action: RoomAction): Promise<RoomSnapshot> {
  return call('POST', '', { op: 'action', code, action });
}

export async function leaveOnlineRoom(code: string): Promise<void> {
  await call('POST', '', { op: 'leave', code });
}

export function fetchRoom(code: string, since = 0): Promise<RoomSnapshot | { unchanged: true; version: number }> {
  return call('GET', `?code=${encodeURIComponent(code)}&since=${since}`);
}

/**
 * Polls the room for changes (about once a second, slower when the tab is hidden).
 * `push` lets callers feed in fresher snapshots from their own action responses.
 */
export function subscribeToRoom(
  code: string,
  onSnapshot: (snap: RoomSnapshot) => void,
  onGone: (message: string) => void,
  onTransientError: (message: string | null) => void
): { stop: () => void; push: (snap: RoomSnapshot) => void } {
  let version = 0;
  let stopped = false;
  let timer: number | undefined;

  const push = (snap: RoomSnapshot) => {
    if (stopped || snap.version < version) return;
    version = snap.version;
    onSnapshot(snap);
  };

  let inFlight = false;
  const tick = async () => {
    if (stopped || inFlight) return;
    inFlight = true;
    window.clearTimeout(timer);
    try {
      const res = await fetchRoom(code, version);
      if (!('unchanged' in res)) push(res);
      onTransientError(null);
    } catch (err) {
      if (err instanceof RoomGoneError) {
        stopped = true;
        onGone(err.message);
        return;
      }
      onTransientError(err instanceof Error ? err.message : 'Connection problem.');
    } finally {
      inFlight = false;
    }
    if (!stopped) {
      timer = window.setTimeout(tick, document.hidden ? 3000 : 1000);
    }
  };

  const onVisible = () => {
    if (!document.hidden && !stopped) void tick();
  };
  document.addEventListener('visibilitychange', onVisible);
  void tick();

  return {
    push,
    stop: () => {
      stopped = true;
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    },
  };
}
