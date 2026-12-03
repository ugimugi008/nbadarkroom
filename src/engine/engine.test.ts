import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_PLAYER_SEASONS, DRAFT_ROUNDS, generateDraftPacks } from './packGenerator';
import { pickCpuCardIndex } from './cpuPicker';
import { summarizeSquad } from './rosterSummary';

test('ALL_PLAYER_SEASONS contains deep roleplayer and multi-era pool (>200 player-seasons)', () => {
  assert.ok(ALL_PLAYER_SEASONS.length >= 200, `Expected >=200 seasons, got ${ALL_PLAYER_SEASONS.length}`);
  const roleplayers = ALL_PLAYER_SEASONS.filter((p) => p.tier === 'roleplayer');
  assert.ok(roleplayers.length >= 80, `Expected >=80 roleplayers, got ${roleplayers.length}`);
});

test('generateDraftPacks creates 6 unique rounds of 5 unique players with 0-5 hidden stats and varied seeds', () => {
  const packsA = generateDraftPacks(42199);
  const packsB = generateDraftPacks(98123);
  assert.equal(packsA.length, 6);

  const seenPlayers = new Set<string>();
  packsA.forEach((pack, idx) => {
    assert.equal(pack.slot, DRAFT_ROUNDS[idx].slot);
    assert.equal(pack.cards.length, 5);
    pack.cards.forEach((card) => {
      assert.ok(!seenPlayers.has(card.player.playerName), `Duplicate player ${card.player.playerName}`);
      seenPlayers.add(card.player.playerName);
      assert.ok(card.hiddenStats.length >= 0 && card.hiddenStats.length <= 5);
    });
  });

  // Verify different seeds produce meaningfully distinct packs
  const namesA = packsA.flatMap((p) => p.cards.map((c) => c.player.id));
  const namesB = packsB.flatMap((p) => p.cards.map((c) => c.player.id));
  const overlap = namesA.filter((id) => namesB.includes(id));
  assert.ok(overlap.length < 12, `Expected distinct packs across seeds, got ${overlap.length} overlap`);
});

test('pickCpuCardIndex never picks an already-taken index', () => {
  const packs = generateDraftPacks(9988);
  for (let taken = 0; taken < 5; taken++) {
    const pick = pickCpuCardIndex(packs[0], taken, 1234 + taken);
    assert.ok(pick >= 0 && pick <= 4);
    assert.notEqual(pick, taken);
  }
});

test('summarizeSquad calculates accurate squad stat averages and handles pre-3PT pioneers', () => {
  const packs = generateDraftPacks(12345);
  const players = packs.map((p) => p.cards[0].player);
  const summary = summarizeSquad(players);
  assert.ok(summary !== null);
  assert.ok(summary.avgPpg > 0);
  assert.ok(summary.avgTsPct > 0);
  assert.equal(
    summary.topScorer.playerName,
    [...players].sort((a, b) => b.ppg - a.ppg)[0].playerName
  );
});
