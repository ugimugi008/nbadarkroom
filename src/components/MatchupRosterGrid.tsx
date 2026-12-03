import React from 'react';
import { getTeamPalette } from '../data/teamColors';
import { DRAFT_ROUNDS } from '../engine/packGenerator';
import type { DraftRoom } from '../types/game';
import { JerseyBadge } from './JerseyBadge';

interface MatchupRosterGridProps {
  room: DraftRoom;
  useTeamColors?: boolean;
}

export const MatchupRosterGrid: React.FC<MatchupRosterGridProps> = ({
  room,
  useTeamColors = false,
}) => {
  const guestLabel = room.guestName || 'Darkroom CPU';

  return (
    <div className="bg-[#141820]/95 border border-white/10 rounded-xl p-4 sm:p-6">
      <div className="grid grid-cols-[74px_1fr_1fr] sm:grid-cols-[88px_1fr_1fr] gap-3 items-center mb-3">
        <div />
        <div className="bg-orange-500 text-slate-950 font-sans text-base sm:text-lg font-extrabold uppercase tracking-wide text-center py-2.5 rounded-lg truncate px-3">
          {room.hostName}
        </div>
        <div className="bg-[#222936] border border-white/15 text-white font-sans text-base sm:text-lg font-extrabold uppercase tracking-wide text-center py-2.5 rounded-lg truncate px-3">
          {guestLabel}
        </div>
      </div>

      <div className="space-y-2.5">
        {DRAFT_ROUNDS.map((round, roundIdx) => {
          const pack = room.roundPacks[roundIdx];
          const pickPair = room.picks[roundIdx];
          const hostIndex = pickPair?.hostCardIndex ?? null;
          const guestIndex = pickPair?.guestCardIndex ?? null;

          // Only reveal names on the roster grid once chosen_revealed / all_revealed (or completed round)
          const isCurrentRound = roundIdx === room.currentRoundIndex;
          const canShowHost =
            hostIndex !== null &&
            (!isCurrentRound || room.revealStage !== 'hidden');
          const canShowGuest =
            guestIndex !== null &&
            (!isCurrentRound || room.revealStage !== 'hidden');

          const hostPlayer = canShowHost && hostIndex !== null ? pack.cards[hostIndex]?.player : null;
          const guestPlayer = canShowGuest && guestIndex !== null ? pack.cards[guestIndex]?.player : null;

          const renderCell = (
            player: typeof hostPlayer,
            lockedHidden: boolean
          ) => {
            if (player) {
              const palette = getTeamPalette(player.teamAbbr);
              return (
                <div
                  className="rounded-lg px-3 py-2.5 border flex items-center gap-3 min-h-[58px]"
                  style={
                    useTeamColors
                      ? {
                          backgroundColor: palette.cardBg,
                          borderColor: palette.cardBorder,
                        }
                      : {
                          backgroundColor: '#12161E',
                          borderColor: 'rgba(255, 255, 255, 0.14)',
                        }
                  }
                >
                  <JerseyBadge
                    teamAbbr={player.teamAbbr}
                    jerseyNumber={player.jerseyNumber}
                    size="sm"
                    useTeamColors={useTeamColors}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="font-sans text-sm font-extrabold text-white uppercase leading-tight truncate">
                      {player.playerName}
                    </div>
                    <div className="font-mono-tabular text-[11px] text-slate-200/80 truncate">
                      {player.teamAbbr} · {player.season} · {player.ppg.toFixed(1)} PPG
                    </div>
                  </div>
                </div>
              );
            }

            if (lockedHidden) {
              return (
                <div className="rounded-lg px-3 py-2.5 border border-dashed border-amber-500/60 bg-amber-500/[0.06] flex items-center justify-center min-h-[58px]">
                  <span className="font-mono-tabular text-xs font-semibold text-amber-400">
                    Mystery Card Locked
                  </span>
                </div>
              );
            }

            return (
              <div className="rounded-lg px-3 py-2.5 border border-white/10 bg-[#11141A]/60 flex items-center justify-center min-h-[58px]">
                <span className="text-xs text-slate-600">—</span>
              </div>
            );
          };

          return (
            <div
              key={round.slot}
              className="grid grid-cols-[74px_1fr_1fr] sm:grid-cols-[88px_1fr_1fr] gap-3 items-center"
            >
              <div className="font-sans text-xs sm:text-sm font-extrabold tracking-wide text-amber-400 text-center whitespace-nowrap">
                {round.slot === '6TH' ? '6TH MAN' : round.slot}
              </div>
              {renderCell(hostPlayer, !canShowHost && hostIndex !== null)}
              {renderCell(guestPlayer, !canShowGuest && guestIndex !== null)}
            </div>
          );
        })}
      </div>
    </div>
  );
};
