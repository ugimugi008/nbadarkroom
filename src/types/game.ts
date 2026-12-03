export type PositionCode = 'PG' | 'SG' | 'SF' | 'PF' | 'C';
export type DraftSlotCode = PositionCode | '6TH';
export type StatKey = 'ppg' | 'rpg' | 'apg' | 'tsPct' | 'threePct' | 'age';
export type EraBucket = 'pioneer' | 'classic' | 'golden' | 'modern' | 'current';
export type PlayerTier = 'legend' | 'star' | 'solid' | 'roleplayer' | 'trap';
export type RevealStage = 'hidden' | 'chosen_revealed' | 'all_revealed';
export type RoomStatus = 'waiting' | 'drafting' | 'finished';
export type PlayerSide = 'host' | 'guest';

export interface PlayerSeasonRecord {
  id: string;
  playerName: string;
  season: string;
  teamAbbr: string;
  position: PositionCode;
  jerseyNumber: string;
  age: number;
  gp: number;
  mpg: number;
  ppg: number;
  rpg: number;
  apg: number;
  spg: number;
  bpg: number;
  tsPct: number;
  threePct: number | null;
  fgPct: number;
  tier: PlayerTier;
  era: EraBucket;
  archetype: string;
}

export interface DealtCard {
  letter: 'A' | 'B' | 'C' | 'D' | 'E';
  player: PlayerSeasonRecord;
  hiddenStats: StatKey[];
}

export interface RoundPack {
  slot: DraftSlotCode;
  label: string;
  cards: DealtCard[];
}

export interface RoundPickPair {
  hostCardIndex: number | null;
  guestCardIndex: number | null;
}

export interface RoomReactions {
  host: string | null;
  guest: string | null;
}

export interface DraftRoom {
  roomCode: string;
  hostUid: string;
  guestUid: string | null;
  hostName: string;
  guestName: string | null;
  status: RoomStatus;
  currentRoundIndex: number;
  firstPicker: PlayerSide;
  activeTurnUid: string | null;
  roundPacks: RoundPack[];
  picks: RoundPickPair[];
  revealStage: RevealStage;
  reactions: RoomReactions;
  simSeed: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TeamPalette {
  abbr: string;
  name: string;
  primary: string;
  secondary: string;
  accent: string;
  cardBg: string;
  cardBorder: string;
}

export interface SquadStatSummary {
  avgPpg: number;
  avgRpg: number;
  avgApg: number;
  avgTsPct: number;
  avgThreePct: number | null;
  avgAge: number;
  topScorer: PlayerSeasonRecord;
}
