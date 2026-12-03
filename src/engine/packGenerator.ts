import { NBA_SEASONS } from '../data/nbaSeasons';
import { NBA_ROLEPLAYERS } from '../data/nbaRoleplayers';
import type {
  DealtCard,
  DraftSlotCode,
  PlayerSeasonRecord,
  PositionCode,
  RoundPack,
  StatKey,
} from '../types/game';
import { createRng, randomInt, shuffleArray } from './rng';

export const ALL_PLAYER_SEASONS: PlayerSeasonRecord[] = [
  ...NBA_SEASONS,
  ...NBA_ROLEPLAYERS,
];

export const DRAFT_ROUNDS: ReadonlyArray<{ slot: DraftSlotCode; label: string }> = [
  { slot: 'PG', label: 'Point Guard' },
  { slot: 'SG', label: 'Shooting Guard' },
  { slot: 'SF', label: 'Small Forward' },
  { slot: 'PF', label: 'Power Forward' },
  { slot: 'C', label: 'Center' },
  { slot: '6TH', label: '6th Man' },
];

export const ALL_STAT_KEYS: readonly StatKey[] = [
  'ppg',
  'rpg',
  'apg',
  'tsPct',
  'threePct',
  'age',
];

const CARD_LETTERS: readonly ('A' | 'B' | 'C' | 'D' | 'E')[] = ['A', 'B', 'C', 'D', 'E'];

type PackThemeMode =
  | 'roleplayer_minefield'
  | 'stat_twin_cluster'
  | 'era_mirage'
  | 'blind_gamble'
  | 'superstar_ambush';

function choosePackTheme(rng: () => number): PackThemeMode {
  const r = rng();
  if (r < 0.34) return 'roleplayer_minefield';
  if (r < 0.62) return 'stat_twin_cluster';
  if (r < 0.80) return 'era_mirage';
  if (r < 0.92) return 'blind_gamble';
  return 'superstar_ambush';
}

function statLineDistance(a: PlayerSeasonRecord, b: PlayerSeasonRecord): number {
  const dPpg = Math.abs(a.ppg - b.ppg) / 5.0;
  const dRpg = Math.abs(a.rpg - b.rpg) / 3.0;
  const dApg = Math.abs(a.apg - b.apg) / 2.5;
  const dTs = Math.abs(a.tsPct - b.tsPct) / 6.0;
  return dPpg + dRpg + dApg + dTs * 0.5;
}

function chooseHiddenStats(
  player: PlayerSeasonRecord,
  theme: PackThemeMode,
  rng: () => number,
  cardIndex: number
): StatKey[] {
  const roll = rng();
  let hideCount: number;

  if (theme === 'blind_gamble') {
    hideCount = randomInt(3, 5, rng);
  } else if (roll < 0.06) {
    hideCount = 0; // Rare fully exposed card that makes players suspicious
  } else if (roll < 0.40) {
    hideCount = 1;
  } else if (roll < 0.76) {
    hideCount = 2;
  } else if (roll < 0.91) {
    hideCount = 3;
  } else {
    hideCount = randomInt(4, 5, rng);
  }

  if (hideCount === 0) return [];

  const priorityPool: StatKey[] = [];

  // Hide N/A on pre-1979 cards often so players can't immediately spot the era!
  if (player.threePct === null && rng() < 0.65) {
    priorityPool.push('threePct');
  } else if (
    (player.threePct === 0 || (player.threePct !== null && player.threePct >= 41)) &&
    rng() < 0.7
  ) {
    priorityPool.push('threePct');
  }

  if (theme === 'stat_twin_cluster') {
    // Hide separating clues (TS%, 3P%, or Age) so the 5 cards look eerily alike
    priorityPool.push('threePct', 'tsPct', 'age');
  } else {
    if (player.ppg >= 28 || player.ppg <= 11) {
      priorityPool.push('ppg');
    }
    if (player.apg >= 9.5 || player.apg <= 1.8) {
      priorityPool.push('apg');
    }
    if (player.tsPct >= 62 || player.tsPct <= 50) {
      priorityPool.push('tsPct');
    }
    if (player.rpg >= 13) {
      priorityPool.push('rpg');
    }
  }

  const dedupedPriority = Array.from(new Set(priorityPool));
  const remaining = shuffleArray(
    ALL_STAT_KEYS.filter((k) => !dedupedPriority.includes(k)),
    rng
  );
  const combined = [...shuffleArray(dedupedPriority, rng), ...remaining];

  // Add slight randomness so the exact same stat slot isn't always hidden across all 5 cards
  if (hideCount === 1 && cardIndex % 2 === 1 && remaining.length > 0 && rng() < 0.4) {
    return [remaining[0]];
  }
  return combined.slice(0, hideCount);
}

function pickPackForPosition(
  pool: PlayerSeasonRecord[],
  usedPlayerNames: Set<string>,
  theme: PackThemeMode,
  rng: () => number
): PlayerSeasonRecord[] {
  const available = shuffleArray(
    pool.filter((p) => !usedPlayerNames.has(p.playerName)),
    rng
  );

  const picked: PlayerSeasonRecord[] = [];
  const pickedNames = new Set<string>();

  const tryAdd = (candidate: PlayerSeasonRecord | undefined) => {
    if (!candidate || pickedNames.has(candidate.playerName) || picked.length >= 5) return;
    picked.push(candidate);
    pickedNames.add(candidate.playerName);
  };

  if (theme === 'roleplayer_minefield') {
    // Heavy dose of roleplayers, solid starters, and sneaky traps — no guaranteed legends!
    const nonLegends = available.filter((p) => p.tier !== 'legend');
    const poolSlice = nonLegends.length >= 5 ? nonLegends : available;
    poolSlice.slice(0, 4).forEach(tryAdd);
    // Optional 1 sneaky solid/star mixed in
    tryAdd(available.find((p) => !pickedNames.has(p.playerName) && p.tier !== 'legend') ?? available[4]);
  } else if (theme === 'stat_twin_cluster') {
    // Pick a non-legend or random anchor, then grab its 4 closest stat-line twins!
    const anchorPool = available.filter((p) => p.tier === 'roleplayer' || p.tier === 'solid' || p.tier === 'star');
    const anchor = anchorPool[0] ?? available[0];
    if (anchor) {
      tryAdd(anchor);
      const twins = available
        .filter((p) => p.playerName !== anchor.playerName)
        .sort((a, b) => statLineDistance(a, anchor) - statLineDistance(b, anchor));
      twins.slice(0, 4).forEach(tryAdd);
    }
  } else if (theme === 'era_mirage') {
    // Blend 1-2 pre-1979 pioneers, 1-2 80s/90s classic/golden, and 1-2 modern/current roleplayers
    const pioneers = available.filter((p) => p.era === 'pioneer');
    const classics = available.filter((p) => p.era === 'classic' || p.era === 'golden');
    const moderns = available.filter((p) => p.era === 'modern' || p.era === 'current');
    tryAdd(pioneers[0]);
    tryAdd(classics[0]);
    tryAdd(moderns[0]);
    tryAdd(pioneers[1] ?? classics[1]);
    tryAdd(moderns[1] ?? classics[2]);
  } else if (theme === 'blind_gamble') {
    // Mix high-volume traps, low-PPG defensive anchors, and 1 wildcard star/roleplayer
    const traps = available.filter((p) => p.tier === 'trap');
    const roleplayers = available.filter((p) => p.tier === 'roleplayer');
    const solids = available.filter((p) => p.tier === 'solid' || p.tier === 'star');
    tryAdd(traps[0]);
    tryAdd(roleplayers[0]);
    tryAdd(roleplayers[1]);
    tryAdd(solids[0]);
    tryAdd(traps[1] ?? available[0]);
  } else {
    // Superstar Ambush (rare!): 1-2 legends disguised among lookalike roleplayers
    const legends = available.filter((p) => p.tier === 'legend');
    const nonLegends = available.filter((p) => p.tier !== 'legend');
    tryAdd(legends[0]);
    tryAdd(nonLegends[0]);
    tryAdd(nonLegends[1]);
    tryAdd(nonLegends[2]);
    tryAdd(legends[1] ?? nonLegends[3]);
  }

  for (const fallback of available) {
    if (picked.length >= 5) break;
    tryAdd(fallback);
  }

  return shuffleArray(picked, rng);
}

export function generateDraftPacks(seed: number): RoundPack[] {
  const rng = createRng(seed);
  const usedPlayerNames = new Set<string>();
  const packs: RoundPack[] = [];

  for (const round of DRAFT_ROUNDS) {
    const pool =
      round.slot === '6TH'
        ? ALL_PLAYER_SEASONS
        : ALL_PLAYER_SEASONS.filter((p) => p.position === (round.slot as PositionCode));

    const theme = choosePackTheme(rng);
    const selected = pickPackForPosition(pool, usedPlayerNames, theme, rng);
    selected.forEach((p) => usedPlayerNames.add(p.playerName));

    const cards: DealtCard[] = selected.map((player, idx) => ({
      letter: CARD_LETTERS[idx],
      player,
      hiddenStats: chooseHiddenStats(player, theme, rng, idx),
    }));

    packs.push({
      slot: round.slot,
      label: round.label,
      cards,
    });
  }

  return packs;
}
