import type { DraftRoom, PlayerSeasonRecord, PlayerSide, SquadStatSummary } from '../types/game';

export function extractSquadPlayers(room: DraftRoom, side: PlayerSide): PlayerSeasonRecord[] {
  const players: PlayerSeasonRecord[] = [];
  room.roundPacks.forEach((pack, idx) => {
    const pickPair = room.picks[idx];
    const cardIdx = side === 'host' ? pickPair?.hostCardIndex : pickPair?.guestCardIndex;
    if (cardIdx !== null && cardIdx !== undefined && pack.cards[cardIdx]) {
      players.push(pack.cards[cardIdx].player);
    }
  });
  return players;
}

export function summarizeSquad(players: PlayerSeasonRecord[]): SquadStatSummary | null {
  if (players.length === 0) return null;

  const count = players.length;
  const avgPpg = Number((players.reduce((s, p) => s + p.ppg, 0) / count).toFixed(1));
  const avgRpg = Number((players.reduce((s, p) => s + p.rpg, 0) / count).toFixed(1));
  const avgApg = Number((players.reduce((s, p) => s + p.apg, 0) / count).toFixed(1));
  const avgTsPct = Number((players.reduce((s, p) => s + p.tsPct, 0) / count).toFixed(1));
  const avgAge = Number((players.reduce((s, p) => s + p.age, 0) / count).toFixed(1));

  const threeEligible = players.filter((p) => p.threePct !== null);
  const avgThreePct =
    threeEligible.length > 0
      ? Number(
          (
            threeEligible.reduce((s, p) => s + (p.threePct ?? 0), 0) /
            threeEligible.length
          ).toFixed(1)
        )
      : null;

  const topScorer = [...players].sort((a, b) => b.ppg - a.ppg)[0];

  return {
    avgPpg,
    avgRpg,
    avgApg,
    avgTsPct,
    avgThreePct,
    avgAge,
    topScorer,
  };
}
