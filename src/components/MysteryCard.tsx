import React from 'react';
import { getTeamPalette } from '../data/teamColors';
import type { DealtCard, DraftSlotCode, StatKey } from '../types/game';
import { JerseyBadge } from './JerseyBadge';

interface MysteryCardProps {
  card: DealtCard;
  cardIndex: number;
  slotCode: DraftSlotCode;
  isRevealed: boolean;
  pickedByLabel: string | null;
  isMyPick: boolean;
  isOpponentPick: boolean;
  canPick: boolean;
  useTeamColors?: boolean;
  onSelect: (index: number) => void;
}

const STAT_META: ReadonlyArray<{ key: StatKey; label: string }> = [
  { key: 'ppg', label: 'PPG' },
  { key: 'rpg', label: 'RPG' },
  { key: 'apg', label: 'APG' },
  { key: 'tsPct', label: 'TS%' },
  { key: 'threePct', label: '3P%' },
  { key: 'age', label: 'AGE' },
];

function formatStatValue(card: DealtCard, key: StatKey): string {
  const p = card.player;
  switch (key) {
    case 'ppg':
      return p.ppg.toFixed(1);
    case 'rpg':
      return p.rpg.toFixed(1);
    case 'apg':
      return p.apg.toFixed(1);
    case 'tsPct':
      return `${p.tsPct.toFixed(1)}%`;
    case 'threePct':
      return p.threePct === null ? 'N/A' : `${p.threePct.toFixed(1)}%`;
    case 'age':
      return String(p.age);
  }
}

export const MysteryCard: React.FC<MysteryCardProps> = ({
  card,
  cardIndex,
  slotCode,
  isRevealed,
  pickedByLabel,
  isMyPick,
  isOpponentPick,
  canPick,
  useTeamColors = false,
  onSelect,
}) => {
  const hiddenSet = new Set(card.hiddenStats);
  const palette = getTeamPalette(card.player.teamAbbr);
  const isTaken = isMyPick || isOpponentPick;

  const cardSurfaceStyle: React.CSSProperties = isRevealed
    ? useTeamColors
      ? {
          backgroundColor: palette.cardBg,
          borderColor: isMyPick
            ? '#F97316'
            : isOpponentPick
              ? '#F59E0B'
              : palette.cardBorder,
        }
      : {
          backgroundColor: '#161B24',
          borderColor: isMyPick
            ? '#F97316'
            : isOpponentPick
              ? '#F59E0B'
              : 'rgba(255, 255, 255, 0.16)',
        }
    : {};

  const ownerHighlightClass = isMyPick
    ? 'ring-2 ring-orange-500'
    : isOpponentPick
      ? 'ring-2 ring-amber-400'
      : '';

  const interactiveClass =
    canPick && !isTaken && !isRevealed
      ? 'hover:border-orange-500 hover:-translate-y-0.5 cursor-pointer'
      : 'cursor-default';

  return (
    <button
      type="button"
      disabled={!canPick || isTaken || isRevealed}
      onClick={() => onSelect(cardIndex)}
      aria-label={
        isRevealed
          ? `${card.player.playerName}, ${card.player.teamAbbr} ${card.player.season}`
          : `Select Mystery ${slotCode} ${card.letter}`
      }
      style={cardSurfaceStyle}
      className={`group text-left w-full rounded-xl p-3 border transition-all duration-150 flex flex-col gap-2.5 focus-visible:outline-2 focus-visible:outline-orange-400 ${
        isRevealed
          ? `animate-card-reveal ${ownerHighlightClass}`
          : `bg-[#1A2029] border-white/15 ${ownerHighlightClass} ${interactiveClass}`
      }`}
    >
      {/* Top Card Header (matches reference screenshots) */}
      {isRevealed ? (
        <div
          className="rounded-lg px-2.5 py-2 border flex items-center gap-2.5 min-h-[56px]"
          style={{
            backgroundColor: 'rgba(0,0,0,0.28)',
            borderColor: 'rgba(255,255,255,0.22)',
          }}
        >
          <JerseyBadge
            teamAbbr={card.player.teamAbbr}
            jerseyNumber={card.player.jerseyNumber}
            size="sm"
            useTeamColors={useTeamColors}
          />
          <div className="min-w-0 flex-1">
            <div className="font-sans text-sm font-extrabold tracking-wide text-white uppercase leading-tight truncate">
              {card.player.playerName}
            </div>
            <div className="font-mono-tabular text-[11px] text-slate-200/85 mt-0.5 truncate">
              {card.player.teamAbbr} · {card.player.season}
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-lg px-2.5 py-2 border border-dashed border-white/25 bg-[#11141A]/60 flex items-center justify-center gap-2 min-h-[56px]">
          <span className="w-6 h-6 rounded-full bg-orange-500 text-slate-950 font-sans font-extrabold text-xs flex items-center justify-center shrink-0">
            {card.letter}
          </span>
          <span className="font-sans text-xs sm:text-sm font-extrabold tracking-wider text-slate-200 uppercase whitespace-nowrap">
            MYSTERY {slotCode} {card.letter}
          </span>
        </div>
      )}

      {/* Owner Status Line when drafted */}
      {pickedByLabel && (
        <div
          className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded text-center truncate ${
            isMyPick
              ? 'bg-orange-500 text-slate-950'
              : 'bg-amber-400 text-slate-950'
          }`}
        >
          {pickedByLabel}
        </div>
      )}

      {/* 6 Stacked Stat Boxes */}
      <div className="flex flex-col gap-1.5">
        {STAT_META.map(({ key, label }) => {
          const wasHidden = hiddenSet.has(key);
          const showQuestion = !isRevealed && wasHidden;

          if (showQuestion) {
            return (
              <div
                key={key}
                className="rounded-lg px-3 py-1.5 border border-dashed border-amber-500/75 bg-amber-500/[0.07] flex flex-col justify-center"
              >
                <span className="text-[10px] font-bold tracking-wider text-amber-400">
                  {label}
                </span>
                <span className="font-mono-tabular text-lg font-bold text-amber-400 leading-tight mt-0.5">
                  ?
                </span>
              </div>
            );
          }

          return (
            <div
              key={key}
              className="rounded-lg px-3 py-1.5 border flex flex-col justify-center transition-colors"
              style={
                isRevealed && wasHidden
                  ? {
                      backgroundColor: 'rgba(255, 255, 255, 0.14)',
                      borderColor: 'rgba(253, 224, 71, 0.55)',
                    }
                  : isRevealed
                    ? {
                        backgroundColor: 'rgba(0, 0, 0, 0.25)',
                        borderColor: 'rgba(255, 255, 255, 0.12)',
                      }
                    : {
                        backgroundColor: '#222936',
                        borderColor: 'rgba(255, 255, 255, 0.08)',
                      }
              }
            >
              <span
                className={`text-[10px] font-bold tracking-wider ${
                  isRevealed && wasHidden ? 'text-amber-300' : 'text-slate-400'
                }`}
              >
                {label}
              </span>
              <span className="font-mono-tabular text-lg font-bold text-white leading-tight mt-0.5">
                {formatStatValue(card, key)}
              </span>
            </div>
          );
        })}
      </div>
    </button>
  );
};
