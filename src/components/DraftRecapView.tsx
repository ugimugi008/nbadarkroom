import React, { useMemo, useState } from 'react';
import { Home, Palette, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { DRAFT_ROUNDS } from '../engine/packGenerator';
import { extractSquadPlayers, summarizeSquad } from '../engine/rosterSummary';
import type { DraftRoom } from '../types/game';
import { MatchupRosterGrid } from './MatchupRosterGrid';
import { MysteryCard } from './MysteryCard';

interface DraftRecapViewProps {
  room: DraftRoom;
  muted: boolean;
  useTeamColors: boolean;
  onToggleTeamColors: () => void;
  onToggleMute: () => void;
  onRematch: () => void;
  onExitToLobby: () => void;
}

export const DraftRecapView: React.FC<DraftRecapViewProps> = ({
  room,
  muted,
  useTeamColors,
  onToggleTeamColors,
  onToggleMute,
  onRematch,
  onExitToLobby,
}) => {
  const [selectedRoundIdx, setSelectedRoundIdx] = useState(0);

  const guestLabel = room.guestName || 'Darkroom CPU';

  const hostSummary = useMemo(
    () => summarizeSquad(extractSquadPlayers(room, 'host')),
    [room]
  );
  const guestSummary = useMemo(
    () => summarizeSquad(extractSquadPlayers(room, 'guest')),
    [room]
  );

  const statRows = useMemo(() => {
    if (!hostSummary || !guestSummary) return [];
    return [
      {
        label: 'AVG PPG',
        hostVal: hostSummary.avgPpg.toFixed(1),
        guestVal: guestSummary.avgPpg.toFixed(1),
        hostNum: hostSummary.avgPpg,
        guestNum: guestSummary.avgPpg,
        higherBetter: true,
      },
      {
        label: 'AVG RPG',
        hostVal: hostSummary.avgRpg.toFixed(1),
        guestVal: guestSummary.avgRpg.toFixed(1),
        hostNum: hostSummary.avgRpg,
        guestNum: guestSummary.avgRpg,
        higherBetter: true,
      },
      {
        label: 'AVG APG',
        hostVal: hostSummary.avgApg.toFixed(1),
        guestVal: guestSummary.avgApg.toFixed(1),
        hostNum: hostSummary.avgApg,
        guestNum: guestSummary.avgApg,
        higherBetter: true,
      },
      {
        label: 'AVG TS%',
        hostVal: `${hostSummary.avgTsPct.toFixed(1)}%`,
        guestVal: `${guestSummary.avgTsPct.toFixed(1)}%`,
        hostNum: hostSummary.avgTsPct,
        guestNum: guestSummary.avgTsPct,
        higherBetter: true,
      },
      {
        label: 'AVG 3P%',
        hostVal:
          hostSummary.avgThreePct !== null
            ? `${hostSummary.avgThreePct.toFixed(1)}%`
            : 'N/A',
        guestVal:
          guestSummary.avgThreePct !== null
            ? `${guestSummary.avgThreePct.toFixed(1)}%`
            : 'N/A',
        hostNum: hostSummary.avgThreePct ?? -1,
        guestNum: guestSummary.avgThreePct ?? -1,
        higherBetter: true,
      },
      {
        label: 'AVG AGE',
        hostVal: hostSummary.avgAge.toFixed(1),
        guestVal: guestSummary.avgAge.toFixed(1),
        hostNum: hostSummary.avgAge,
        guestNum: guestSummary.avgAge,
        higherBetter: false,
      },
    ];
  }, [hostSummary, guestSummary]);

  const archivePack = room.roundPacks[selectedRoundIdx];
  const archivePicks = room.picks[selectedRoundIdx];

  return (
    <div className="min-h-screen darkroom-grid-bg text-slate-100 py-6 px-4 sm:px-6">
      <div className="max-w-[1380px] mx-auto space-y-6">
        {/* Header Bar */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-amber-400">
              Darkroom Tape Developed · 6-Position Blind Draft
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-wide text-[#F3EAD8] uppercase mt-1">
              Final Draft Recap
            </h1>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onToggleTeamColors}
              aria-pressed={useTeamColors}
              aria-label={useTeamColors ? 'Disable team colors' : 'Enable team colors'}
              className={`inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                useTeamColors
                  ? 'bg-amber-500/20 border-amber-500/60 text-amber-300'
                  : 'bg-[#161A22] hover:bg-[#1E2430] border-white/10 text-slate-300'
              }`}
            >
              <Palette className="w-4 h-4 shrink-0" />
              Team Colors
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="p-2.5 rounded-lg bg-[#161A22] hover:bg-[#1E2430] border border-white/10 text-slate-300 hover:text-white transition-colors"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onRematch}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4 shrink-0" />
              New Draft
            </button>
            <button
              type="button"
              onClick={onExitToLobby}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#161A22] hover:bg-[#1E2430] border border-white/15 text-slate-200 font-semibold text-sm transition-colors whitespace-nowrap"
            >
              <Home className="w-4 h-4 shrink-0" />
              Main Menu
            </button>
          </div>
        </header>

        {/* Squad Averages Side-by-Side Comparison */}
        {hostSummary && guestSummary && (
          <section
            aria-label="Squad Statistical Comparison"
            className="bg-[#141820]/95 border border-white/10 rounded-xl p-5 sm:p-6 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-xl sm:text-2xl font-bold tracking-wide text-[#F3EAD8] uppercase">
                Squad Stat Averages
              </h2>
              <span className="text-xs text-slate-400">
                Leading Scorers: <strong className="text-amber-300">{hostSummary.topScorer.playerName}</strong> ({hostSummary.topScorer.ppg.toFixed(1)} PPG) vs.{' '}
                <strong className="text-slate-200">{guestSummary.topScorer.playerName}</strong> ({guestSummary.topScorer.ppg.toFixed(1)} PPG)
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {statRows.map((row) => {
                const hostLeads =
                  row.higherBetter && row.hostNum > row.guestNum;
                const guestLeads =
                  row.higherBetter && row.guestNum > row.hostNum;

                return (
                  <div
                    key={row.label}
                    className="rounded-lg bg-[#0D1016] border border-white/10 p-3.5 space-y-2.5"
                  >
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 text-center">
                      {row.label}
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="truncate text-slate-400 flex-1 min-w-0">
                          {room.hostName}
                        </span>
                        <span
                          className={`font-mono-tabular text-sm font-bold shrink-0 ${
                            hostLeads ? 'text-amber-400' : 'text-white'
                          }`}
                        >
                          {row.hostVal}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="truncate text-slate-400 flex-1 min-w-0">
                          {guestLabel}
                        </span>
                        <span
                          className={`font-mono-tabular text-sm font-bold shrink-0 ${
                            guestLeads ? 'text-amber-400' : 'text-slate-200'
                          }`}
                        >
                          {row.guestVal}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Complete 2-Column Matchup Roster Grid */}
        <section aria-label="Completed Draft Rosters" className="space-y-3">
          <h2 className="font-display text-xl sm:text-2xl font-bold tracking-wide text-[#F3EAD8] uppercase">
            Drafted Lineups
          </h2>
          <MatchupRosterGrid room={room} useTeamColors={useTeamColors} />
        </section>

        {/* Round-by-Round Pack Archive */}
        {archivePack && (
          <section
            aria-label="Round-by-Round Pack Archive"
            className="bg-[#141820]/95 border border-white/10 rounded-xl p-5 sm:p-6 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-bold tracking-wide text-[#F3EAD8] uppercase">
                  Pack Archive &amp; Missed Picks
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Inspect every dealt card from each round — gold-bordered stats were masked as ? during the blind draft.
                </p>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {DRAFT_ROUNDS.map((round, idx) => (
                  <button
                    key={round.slot}
                    type="button"
                    onClick={() => setSelectedRoundIdx(idx)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-extrabold tracking-wide whitespace-nowrap transition-colors ${
                      selectedRoundIdx === idx
                        ? 'bg-amber-500 border-amber-400 text-slate-950'
                        : 'bg-[#0D1016] border-white/10 text-slate-300 hover:text-white hover:border-white/25'
                    }`}
                  >
                    {round.slot === '6TH' ? '6TH MAN' : round.slot}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
              {archivePack.cards.map((card, idx) => {
                const isHostPick = archivePicks?.hostCardIndex === idx;
                const isGuestPick = archivePicks?.guestCardIndex === idx;
                const pickedByLabel = isHostPick
                  ? `${room.hostName}'s Pick`
                  : isGuestPick
                    ? `${guestLabel}'s Pick`
                    : 'Undrafted';

                return (
                  <MysteryCard
                    key={`${archivePack.slot}-${card.player.id}`}
                    card={card}
                    cardIndex={idx}
                    slotCode={archivePack.slot}
                    isRevealed={true}
                    pickedByLabel={pickedByLabel}
                    isMyPick={isHostPick}
                    isOpponentPick={isGuestPick}
                    canPick={false}
                    useTeamColors={useTeamColors}
                    onSelect={() => {}}
                  />
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
