// Server-side game rules for online rooms. The server is the only writer,
// so every move is checked here before it is saved.
import type { DraftRoom, PlayerSide, RoundPack } from '../../src/types/game';

export interface StoredRoom {
  room: DraftRoom;
  hostToken: string;
  guestToken: string | null;
}

export type RoomAction =
  | { type: 'pick'; round: number; cardIndex: number }
  | { type: 'reveal'; round: number }
  | { type: 'advance'; round: number }
  | { type: 'react'; chip: string };

export class RuleError extends Error {
  status: number;
  constructor(message: string, status = 409) {
    super(message);
    this.status = status;
  }
}

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRoomCode(): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let code = '';
  for (const b of bytes) code += CODE_CHARS[b % CODE_CHARS.length];
  return code;
}

export function normalizeRoomCode(input: unknown): string {
  return String(input ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

export function sanitizeDisplayName(name: unknown): string {
  return String(name ?? '').trim().replace(/\s+/g, ' ').slice(0, 24);
}

export function isValidToken(token: string | null): token is string {
  return !!token && /^[A-Za-z0-9-]{16,64}$/.test(token);
}

export function sideForToken(rec: StoredRoom, token: string): PlayerSide | null {
  if (rec.hostToken === token) return 'host';
  if (rec.guestToken && rec.guestToken === token) return 'guest';
  return null;
}

function validatePacks(packs: unknown): RoundPack[] {
  if (!Array.isArray(packs) || packs.length < 1 || packs.length > 12) {
    throw new RuleError('Invalid draft packs.', 400);
  }
  for (const pack of packs) {
    if (!pack || !Array.isArray(pack.cards) || pack.cards.length < 2 || pack.cards.length > 10) {
      throw new RuleError('Invalid draft packs.', 400);
    }
  }
  return packs as RoundPack[];
}

export function buildNewRoom(
  code: string,
  hostToken: string,
  rawName: unknown,
  rawPacks: unknown,
  rawSimSeed: unknown
): StoredRoom {
  const hostName = sanitizeDisplayName(rawName);
  if (!hostName) throw new RuleError('Enter your player name before creating a room.', 400);
  const roundPacks = validatePacks(rawPacks);
  const simSeed = Number.isSafeInteger(rawSimSeed) ? (rawSimSeed as number) : 1;
  const now = Date.now();
  return {
    hostToken,
    guestToken: null,
    room: {
      roomCode: code,
      hostUid: 'host',
      guestUid: null,
      hostName,
      guestName: null,
      status: 'waiting',
      currentRoundIndex: 0,
      firstPicker: 'host',
      activeTurnUid: 'host',
      roundPacks,
      picks: roundPacks.map(() => ({ hostCardIndex: null, guestCardIndex: null })),
      revealStage: 'hidden',
      reactions: { host: null, guest: null },
      simSeed,
      createdAt: now,
      updatedAt: now,
    },
  };
}

export function joinRoom(rec: StoredRoom, token: string, rawName: unknown): StoredRoom | null {
  // Returns null when nothing changes (player is already seated in this room).
  if (sideForToken(rec, token)) return null;
  const guestName = sanitizeDisplayName(rawName);
  if (!guestName) throw new RuleError('Enter your player name before joining a room.', 400);
  if (rec.room.status !== 'waiting' || rec.guestToken !== null) {
    throw new RuleError(`Room ${rec.room.roomCode} already has two players.`);
  }
  return {
    ...rec,
    guestToken: token,
    room: {
      ...rec.room,
      guestUid: 'guest',
      guestName,
      status: 'drafting',
      updatedAt: Date.now(),
    },
  };
}

/** Applies an action. Returns null for harmless no-ops (e.g. both players pressed "next"). */
export function applyAction(room: DraftRoom, side: PlayerSide, action: RoomAction): DraftRoom | null {
  if (room.status !== 'drafting') return null;
  const rIdx = room.currentRoundIndex;

  switch (action?.type) {
    case 'pick': {
      if (action.round !== rIdx || room.revealStage !== 'hidden') return null;
      if (room.activeTurnUid !== side) throw new RuleError("It's not your turn.");
      const pack = room.roundPacks[rIdx];
      const cardIndex = action.cardIndex;
      if (!Number.isInteger(cardIndex) || cardIndex < 0 || cardIndex >= pack.cards.length) {
        throw new RuleError('Invalid card.', 400);
      }
      const pair = room.picks[rIdx];
      if (pair.hostCardIndex === cardIndex || pair.guestCardIndex === cardIndex) {
        throw new RuleError('That card is already taken.');
      }
      const updatedPair =
        side === 'host' ? { ...pair, hostCardIndex: cardIndex } : { ...pair, guestCardIndex: cardIndex };
      const bothPicked = updatedPair.hostCardIndex !== null && updatedPair.guestCardIndex !== null;
      return {
        ...room,
        picks: room.picks.map((p, i) => (i === rIdx ? updatedPair : p)),
        activeTurnUid: bothPicked ? null : side === 'host' ? 'guest' : 'host',
        revealStage: bothPicked ? 'chosen_revealed' : 'hidden',
        updatedAt: Date.now(),
      };
    }
    case 'reveal': {
      if (action.round !== rIdx || room.revealStage !== 'chosen_revealed') return null;
      return { ...room, revealStage: 'all_revealed', updatedAt: Date.now() };
    }
    case 'advance': {
      if (action.round !== rIdx || room.revealStage !== 'all_revealed') return null;
      const nextIdx = rIdx + 1;
      if (nextIdx >= room.roundPacks.length) {
        return { ...room, status: 'finished', updatedAt: Date.now() };
      }
      const nextFirst: PlayerSide = nextIdx % 2 === 0 ? 'host' : 'guest';
      return {
        ...room,
        currentRoundIndex: nextIdx,
        firstPicker: nextFirst,
        activeTurnUid: nextFirst,
        revealStage: 'hidden',
        reactions: { host: null, guest: null },
        updatedAt: Date.now(),
      };
    }
    case 'react': {
      const chip = String(action.chip ?? '').slice(0, 24);
      if (!chip) return null;
      return { ...room, reactions: { ...room.reactions, [side]: chip }, updatedAt: Date.now() };
    }
    default:
      throw new RuleError('Unknown action.', 400);
  }
}
