import type { DealtCard, RoundPack } from '../types/game';
import { createRng } from './rng';

function scoreVisibleCard(card: DealtCard, rng: () => number): number {
  const hidden = new Set(card.hiddenStats);
  const p = card.player;

  // CPU evaluates only the stats it can actually see, plus a small mystery gamble bonus
  let score = 0;
  score += hidden.has('ppg') ? 21 : p.ppg * 1.15;
  score += hidden.has('rpg') ? 7 : p.rpg * 0.7;
  score += hidden.has('apg') ? 5 : p.apg * 0.85;
  score += hidden.has('tsPct') ? 56 * 0.55 : p.tsPct * 0.65;
  score += hidden.has('threePct') ? 32 * 0.25 : (p.threePct ?? 30) * 0.28;

  if (!hidden.has('age')) {
    // Slight preference for prime age 23-30
    if (p.age >= 23 && p.age <= 30) score += 2.5;
    else if (p.age >= 34) score -= 2.0;
  }

  // Controlled gamble bias when 4-5 stats are hidden
  if (card.hiddenStats.length >= 4) {
    score += (rng() - 0.35) * 12;
  } else {
    score += (rng() - 0.5) * 4;
  }

  return score;
}

export function pickCpuCardIndex(
  pack: RoundPack,
  alreadyTakenIndex: number | null,
  seed: number
): number {
  const rng = createRng(seed);
  const candidates = pack.cards
    .map((card, index) => ({ card, index }))
    .filter(({ index }) => index !== alreadyTakenIndex);

  if (candidates.length === 0) return 0;

  let bestIndex = candidates[0].index;
  let bestScore = -Infinity;

  for (const { card, index } of candidates) {
    const score = scoreVisibleCard(card, rng);
    if (score > bestScore) {
      bestScore = score;
      bestIndex = index;
    }
  }

  return bestIndex;
}
