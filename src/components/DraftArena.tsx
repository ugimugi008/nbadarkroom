import React, { useState } from 'react';
import { Volume2, VolumeX, LayoutGrid, LogOut, ArrowRight, Eye, Palette } from 'lucide-react';
import { DRAFT_ROUNDS } from '../engine/packGenerator';
import type { DraftRoom, PlayerSide } from '../types/game';
import { MysteryCard } from './MysteryCard';
import { MatchupRosterGrid } from './MatchupRosterGrid';

const REACTION_CHIPS = ['Cooked', 'Robbery', 'Locked Up', 'Brick Squad', 'No Shot'] as const;

interface DraftArenaProps {
  room: DraftRoom;
  mySide: PlayerSide;
  myUid: string;
  isSoloCpu: boolean;
  cpuThinking: boolean;
  muted: boolean;
  useTeamColors: boolean;
  onToggleTeamColors: () => void;
  onToggleMute: () => void;
  onSelectCard: (cardIndex: number) => void;
  onRevealRemaining: () => void;
  onAdvanceRound: () => void;
  onSendReaction: (chip: string) => void;
  onExitMatch: () => void;
}

export const DraftArena: React.FC<DraftArenaProps> = ({
  room,
  mySide,
  myUid,
  isSoloCpu,
  cpuThinking,
  muted,
  useTeamColors,
  onToggleTeamColors,
  onToggleMute,
  onSelectCard,
  onRevealRemaining,
  onAdvanceRound,
  onSendReaction,
  onExitMatch,
}) => {
  const [showRosterGrid, setShowRosterGrid] = useState(false);

  const currentRound = DRAFT_ROUNDS[room.currentRoundIndex];
  const currentPack = room.roundPacks[room.currentRoundIndex];
  const currentPicks = room.picks[room.currentRoundIndex];
  const hostPick = currentPicks?.hostCardIndex ?? null;
  const guestPick = currentPicks?.guestCardIndex ?? null;

  const isMyTurn =
    room.revealStage === 'hidden' &&
    !cpuThinking &&
    room.activeTurnUid === myUid;

  const opponentName =
    mySide === 'host' ? room.guestName || 'CPU' : room.hostName;
  const myName =
    mySide === 'host' ? room.hostName : room.guestName || 'Player 2';

  const myPickIndex = mySide === 'host' ? hostPick : guestPick;
  const opponentPickIndex = mySide === 'host' ? guestPick : hostPick;

  const myReaction = room.reactions[mySide];
  const opponentReaction =
    mySide === 'host' ? room.reactions.guest : room.reactions.host;

  const isFinalRound = room.currentRoundIndex === DRAFT_ROUNDS.length - 1;
  const nextRoundLabel = !isFinalRound
    ? DRAFT_ROUNDS[room.currentRoundIndex + 1].slot === '6TH'
      ? '6TH MAN'
      : DRAFT_ROUNDS[room.currentRoundIndex + 1].slot
    : '';

  const getRoundProgress = (roundIdx: number): string => {
    if (roundIdx < room.currentRoundIndex) return '5/5';
    if (roundIdx > room.currentRoundIndex) return '0/5';
    if (room.revealStage === 'all_revealed') return '5/5';
    if (room.revealStage === 'chosen_revealed') return '2/5';
    const pair = room.picks[roundIdx];
    const count =
      (pair?.hostCardIndex !== null ? 1 : 0) +
      (pair?.guestCardIndex !== null ? 1 : 0);
    return `${count}/5`;
  };

  return (
    <div className="min-h-screen darkroom-grid-bg text-slate-100 flex flex-col">
      {/* Compact Game Arena Controls & Top Position Stepper */}
      <div className="max-w-[1380px] w-full mx-auto px-4 sm:px-6 pt-4 pb-8 space-y-5 flex-1">
        {/* Top Position Stepper + Utility Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav
            aria-label="Draft Rounds"
            className="flex items-center gap-2 overflow-x-auto pb-1 flex-1 min-w-0"
          >
            {DRAFT_ROUNDS.map((round, idx) => {
              const isActive = idx === room.currentRoundIndex;
              const isCompleted =
                idx < room.currentRoundIndex ||
                (isActive && room.revealStage === 'all_revealed');
              const progress = getRoundProgress(idx);

              return (
                <div
                  key={round.slot}
                  className={`flex items-center justify-between gap-3 px-3.5 py-2 rounded-lg border text-xs font-bold tracking-wide whitespace-nowrap shrink-0 transition-colors ${
                    isActive
                      ? 'bg-orange-500 border-orange-400 text-slate-950'
                      : isCompleted
                        ? 'bg-[#1A2029] border-amber-500/60 text-amber-400'
                        : 'bg-[#1A2029]/70 border-white/10 text-slate-400'
                  }`}
                >
                  <span className="font-sans text-sm font-extrabold tracking-wider leading-none">
                    {round.slot === '6TH' ? '6TH MAN' : round.slot}
                  </span>
                  <span
                    className={`font-mono-tabular text-[11px] px-1.5 py-0.5 rounded ${
                      isActive
                        ? 'bg-slate-950/20 text-slate-950'
                        : 'bg-black/30 text-slate-300'
                    }`}
                  >
                    {progress}
                  </span>
                </div>
              );
            })}
          </nav>

          {/* Compact Utility Buttons */}
          <div className="flex items-center gap-2 shrink-0">
            {!isSoloCpu && (
              <span className="font-mono-tabular text-xs text-slate-400 px-2.5 py-1.5 rounded-lg bg-[#1A2029] border border-white/10">
                Room {room.roomCode}
              </span>
            )}
            <button
              type="button"
              onClick={() => setShowRosterGrid((prev) => !prev)}
              aria-pressed={showRosterGrid}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                showRosterGrid
                  ? 'bg-orange-500 border-orange-400 text-slate-950'
                  : 'bg-[#1A2029] hover:bg-[#222936] border-white/10 text-slate-200'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
              {showRosterGrid ? 'Back to Cards' : 'Matchup Grid'}
            </button>
            <button
              type="button"
              onClick={onToggleTeamColors}
              aria-pressed={useTeamColors}
              aria-label={useTeamColors ? 'Disable team colors' : 'Enable team colors'}
              title={useTeamColors ? 'Team Colors: On' : 'Team Colors: Off'}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                useTeamColors
                  ? 'bg-amber-500/20 border-amber-500/60 text-amber-300'
                  : 'bg-[#1A2029] hover:bg-[#222936] border-white/10 text-slate-300'
              }`}
            >
              <Palette className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Team Colors</span>
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="p-2 rounded-lg bg-[#1A2029] hover:bg-[#222936] border border-white/10 text-slate-300 hover:text-white transition-colors"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onExitMatch}
              aria-label="Leave match"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1A2029] hover:bg-red-500/15 border border-white/10 hover:border-red-500/40 text-xs font-semibold text-slate-300 hover:text-red-200 transition-colors whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              Exit
            </button>
          </div>
        </div>

        {/* Round Title + Turn / Reveal Status Banner */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-white/10 pb-3">
          <div>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-wide text-white uppercase leading-none">
              {currentRound.label}
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              {room.firstPicker === mySide
                ? `${myName} picks first this round · ${opponentName} picks second`
                : `${opponentName} picks first this round · ${myName} picks second`}
            </p>
          </div>

          <div className="flex items-center gap-3">
            {room.revealStage === 'hidden' && (
              <div
                className={`px-4 py-2 rounded-lg border text-sm font-semibold whitespace-nowrap ${
                  isMyTurn
                    ? 'bg-orange-500/15 border-orange-500 text-orange-300'
                    : 'bg-[#1A2029] border-white/15 text-slate-300'
                }`}
              >
                {isMyTurn
                  ? 'Your Turn — Pick a Mystery Card'
                  : cpuThinking
                    ? `${opponentName} is scouting the board...`
                    : `Waiting for ${opponentName} to pick...`}
              </div>
            )}

            {room.revealStage === 'chosen_revealed' && (
              <button
                type="button"
                onClick={onRevealRemaining}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm transition-colors whitespace-nowrap"
              >
                <Eye className="w-4 h-4 shrink-0" />
                Reveal Remaining Cards
              </button>
            )}

            {room.revealStage === 'all_revealed' && (
              <button
                type="button"
                onClick={onAdvanceRound}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-orange-500 hover:bg-orange-400 text-slate-950 font-bold text-sm transition-colors whitespace-nowrap"
              >
                {isFinalRound
                  ? 'Finish Draft & View Recap'
                  : `Next Round: ${nextRoundLabel}`}
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            )}
          </div>
        </div>

        {/* Reaction Bar during Reveal Beats */}
        {room.revealStage !== 'hidden' && !showRosterGrid && (
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#1A2029] border border-white/10 rounded-xl px-4 py-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-slate-400 mr-1">
                Quick Reaction:
              </span>
              {REACTION_CHIPS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => onSendReaction(chip)}
                  className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                    myReaction === chip
                      ? 'bg-orange-500 text-slate-950'
                      : 'bg-[#222936] hover:bg-slate-700 text-slate-200 border border-white/10'
                  }`}
                >
                  {chip}
                </button>
              ))}
            </div>

            {opponentReaction && (
              <div className="text-xs text-amber-300 font-medium">
                {opponentName}: &ldquo;{opponentReaction}&rdquo;
              </div>
            )}
          </div>
        )}

        {/* Main Stage: Either 5-Card Draft Board OR 2-Column Matchup Roster Grid */}
        {showRosterGrid ? (
          <MatchupRosterGrid room={room} useTeamColors={useTeamColors} />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
            {currentPack.cards.map((card, idx) => {
              const isMyPick = myPickIndex === idx;
              const isOpponentPick = opponentPickIndex === idx;
              const isChosen = isMyPick || isOpponentPick;

              const isRevealed =
                room.revealStage === 'all_revealed' ||
                (room.revealStage === 'chosen_revealed' && isChosen);

              const pickedByLabel = isMyPick
                ? `${myName}'s Pick`
                : isOpponentPick
                  ? `${opponentName}'s Pick`
                  : room.revealStage === 'all_revealed'
                    ? 'Missed Opportunity'
                    : null;

              return (
                <MysteryCard
                  key={`${currentPack.slot}-${card.player.id}`}
                  card={card}
                  cardIndex={idx}
                  slotCode={currentPack.slot}
                  isRevealed={isRevealed}
                  pickedByLabel={pickedByLabel}
                  isMyPick={isMyPick}
                  isOpponentPick={isOpponentPick}
                  canPick={isMyTurn}
                  useTeamColors={useTeamColors}
                  onSelect={onSelectCard}
                />
              );
            })}
          </div>
        )}

        {/* Compact Mini Roster Strip below cards for instant context */}
        {!showRosterGrid && (
          <div className="pt-2">
            <MatchupRosterGrid room={room} useTeamColors={useTeamColors} />
          </div>
        )}
      </div>
    </div>
  );
};
