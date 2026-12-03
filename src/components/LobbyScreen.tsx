import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { Copy, LogIn, LogOut, Play } from 'lucide-react';
import { normalizeRoomCode } from '../services/roomService';

type MenuOption = 'solo' | 'online' | 'rules';

const MENU_ITEMS: ReadonlyArray<{ id: MenuOption; label: string; sub: string }> = [
  { id: 'solo', label: 'SOLO VS. CPU', sub: '6-Round Blind Draft' },
  { id: 'online', label: 'ONLINE ROOM CODE', sub: '2-Player Live Match' },
  { id: 'rules', label: 'DARKROOM RULES', sub: 'Pack & Reveal Briefing' },
];

interface LobbyScreenProps {
  user: User | null;
  authReady: boolean;
  playerName: string;
  onChangePlayerName: (name: string) => void;
  onStartSolo: () => void;
  onSignInGoogle: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onCreateRoom: () => Promise<void>;
  onJoinRoom: (code: string) => Promise<void>;
  useTeamColors: boolean;
  onToggleTeamColors: () => void;
  busy: boolean;
  errorMsg: string | null;
}

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  user,
  authReady,
  playerName,
  onChangePlayerName,
  onStartSolo,
  onSignInGoogle,
  onSignOut,
  onCreateRoom,
  onJoinRoom,
  useTeamColors,
  onToggleTeamColors,
  busy,
  errorMsg,
}) => {
  const [selectedMenu, setSelectedMenu] = useState<MenuOption>('solo');
  const [joinCode, setJoinCode] = useState('');

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }

      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const idx = MENU_ITEMS.findIndex((item) => item.id === selectedMenu);
        const delta = e.key === 'ArrowDown' ? 1 : -1;
        const nextIdx = (idx + delta + MENU_ITEMS.length) % MENU_ITEMS.length;
        setSelectedMenu(MENU_ITEMS[nextIdx].id);
        return;
      }

      if ((e.key === 'Enter' || e.key === ' ') && selectedMenu === 'solo' && !busy) {
        e.preventDefault();
        onStartSolo();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedMenu, busy, onStartSolo]);

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onJoinRoom(joinCode);
  };

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#08090C] flex flex-col justify-between">
      {/* Retro Silent Hill Atmospheric Darkroom Backdrop + CRT Scanlines + Vignette */}
      <div className="absolute inset-0 pointer-events-none">
        <img
          src="/src/assets/images/darkroom_menu_bg_1796259903725.jpg"
          alt="Foggy tungsten-lit NBA Darkroom locker room corridor"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center opacity-70 scale-[1.01]"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#07080B] via-[#07080B]/88 to-[#07080B]/30" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#07080B] via-transparent to-[#07080B]/70" />
        <div className="absolute inset-0 darkroom-vignette" />
        <div className="absolute inset-0 darkroom-scanlines opacity-35" />
      </div>

      {/* Main Content */}
      <main className="relative z-10 max-w-6xl w-full mx-auto px-6 py-10 lg:py-14 flex-1 flex items-center">
        <div className="w-full max-w-xl space-y-8">
          {/* Retro Horror Serif Title Lockup */}
          <header className="space-y-3">
            <h1
              className="font-display text-4xl sm:text-6xl font-bold tracking-[0.1em] sm:tracking-[0.14em] text-[#F3EAD8] leading-[1.02] uppercase"
              style={{
                textShadow:
                  '0 0 32px rgba(185, 28, 28, 0.38), 0 3px 10px rgba(0, 0, 0, 0.92)',
              }}
            >
              NBA DARKROOM
            </h1>
            <div className="h-px w-full max-w-md bg-gradient-to-r from-amber-500/75 via-red-800/60 to-transparent" />
            <p className="text-xs sm:text-sm tracking-wide text-stone-300/90">
              1946–Present NBA Blind Draft · Hidden Stat Lines · Roleplayers &amp; Legends
            </p>
          </header>

          {/* Classic Silent Hill Vertical Selection List */}
          <nav aria-label="Main Menu" className="space-y-1">
            {MENU_ITEMS.map((item) => {
              const active = selectedMenu === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? 'true' : undefined}
                  onClick={() => setSelectedMenu(item.id)}
                  className={`group w-full text-left flex items-center justify-between px-4 py-3 transition-all duration-150 border-y ${
                    active
                      ? 'bg-gradient-to-r from-red-950/60 via-amber-950/25 to-transparent border-amber-500/35 text-[#F6EFE0]'
                      : 'border-transparent text-stone-400 hover:text-stone-200 hover:bg-white/[0.03]'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <span
                      aria-hidden="true"
                      className={`w-4 text-sm transition-opacity ${
                        active ? 'opacity-100 text-amber-400' : 'opacity-0'
                      }`}
                    >
                      ▸
                    </span>
                    <span
                      className="font-display text-xl sm:text-2xl font-semibold tracking-[0.12em]"
                      style={
                        active
                          ? { textShadow: '0 0 18px rgba(245, 158, 11, 0.35)' }
                          : undefined
                      }
                    >
                      {item.label}
                    </span>
                  </span>
                  <span className="text-[11px] uppercase tracking-widest text-stone-400 hidden sm:inline">
                    {item.sub}
                  </span>
                </button>
              );
            })}
          </nav>

          {/* Active Option Dossier Panel */}
          <section className="bg-[#0D1016]/90 border border-amber-500/20 rounded-lg p-5 sm:p-6 space-y-5 shadow-2xl">
            {selectedMenu !== 'rules' && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <label
                    htmlFor="player-name-input"
                    className="block text-[11px] font-bold uppercase tracking-[0.18em] text-stone-400"
                  >
                    Draft Operator Name
                  </label>
                  <input
                    id="player-name-input"
                    type="text"
                    maxLength={24}
                    value={playerName}
                    onChange={(e) => onChangePlayerName(e.target.value)}
                    placeholder="Enter display name (e.g., Isaac)"
                    className="w-full px-4 py-2.5 rounded bg-[#07090D] border border-white/15 text-[#F3EAD8] placeholder:text-stone-600 focus:outline-none focus:border-amber-500/80 transition-colors"
                  />
                </div>

                {/* Pre-Game Team Colors Toggle */}
                <div className="flex items-center justify-between gap-4 pt-1 border-t border-white/10">
                  <div className="min-w-0">
                    <label
                      htmlFor="team-colors-toggle"
                      className="block text-xs font-bold uppercase tracking-[0.14em] text-[#F3EAD8] cursor-pointer"
                    >
                      Team Colors
                    </label>
                    <p className="text-[11px] text-stone-400 mt-0.5">
                      {useTeamColors
                        ? 'On — franchise colors on revealed cards & rosters'
                        : 'Off — minimal darkroom slate cards & rosters'}
                    </p>
                  </div>
                  <button
                    id="team-colors-toggle"
                    type="button"
                    role="switch"
                    aria-checked={useTeamColors}
                    onClick={onToggleTeamColors}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-amber-400 ${
                      useTeamColors
                        ? 'bg-amber-500 border-amber-400'
                        : 'bg-[#07090D] border-white/20'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full transition-transform ${
                        useTeamColors
                          ? 'translate-x-6 bg-slate-950'
                          : 'translate-x-1 bg-stone-400'
                      }`}
                    />
                  </button>
                </div>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="px-4 py-3 rounded bg-red-950/60 border border-red-700/60 text-red-200 text-sm"
              >
                {errorMsg}
              </div>
            )}

            {selectedMenu === 'solo' && (
              <div className="space-y-3">
                <button
                  type="button"
                  data-start="true"
                  disabled={busy}
                  onClick={onStartSolo}
                  className="w-full flex items-center justify-center gap-2.5 py-3 px-6 rounded bg-amber-500 hover:bg-amber-400 active:scale-[0.99] text-slate-950 font-extrabold text-sm tracking-wider uppercase transition-all disabled:opacity-50 whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-current shrink-0" />
                  Enter Darkroom
                </button>
                <p className="text-xs text-stone-400">
                  Draft 6 slots against the CPU from randomized roleplayer minefields, stat twins, and era traps.
                </p>
              </div>
            )}

            {selectedMenu === 'online' && (
              <div className="space-y-4">
                {!authReady ? (
                  <p className="text-sm text-stone-400 py-1">Checking account session...</p>
                ) : !user ? (
                  <div className="space-y-3">
                    <p className="text-sm text-stone-300">
                      Sign in with Google to generate or join a 6-character room code against a friend.
                    </p>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={onSignInGoogle}
                      className="w-full flex items-center justify-center gap-2.5 py-3 px-6 rounded bg-[#F3EAD8] hover:bg-white text-slate-950 font-bold text-sm transition-colors disabled:opacity-50 whitespace-nowrap"
                    >
                      <LogIn className="w-4 h-4 shrink-0" />
                      Sign in with Google
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between text-xs text-stone-400 pb-2 border-b border-white/10">
                      <span className="truncate">
                        Signed in as{' '}
                        <strong className="text-stone-200">
                          {user.displayName || user.email}
                        </strong>
                      </span>
                      <button
                        type="button"
                        onClick={onSignOut}
                        className="inline-flex items-center gap-1 text-stone-400 hover:text-white transition-colors shrink-0 ml-2"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        Sign out
                      </button>
                    </div>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={onCreateRoom}
                      className="w-full flex items-center justify-center gap-2 py-3 px-5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm tracking-wider uppercase transition-colors disabled:opacity-50 whitespace-nowrap"
                    >
                      <Copy className="w-4 h-4 shrink-0" />
                      Create Room Code
                    </button>

                    <div className="relative flex items-center py-0.5">
                      <div className="flex-grow border-t border-white/10" />
                      <span className="mx-3 text-[11px] font-semibold tracking-widest text-stone-500">
                        OR JOIN FRIEND
                      </span>
                      <div className="flex-grow border-t border-white/10" />
                    </div>

                    <form onSubmit={handleJoinSubmit} className="flex gap-2">
                      <label htmlFor="room-code-input" className="sr-only">
                        6-Character Room Code
                      </label>
                      <input
                        id="room-code-input"
                        type="text"
                        maxLength={6}
                        value={joinCode}
                        onChange={(e) => setJoinCode(normalizeRoomCode(e.target.value))}
                        placeholder="ROOM CODE"
                        className="flex-1 min-w-0 px-3.5 py-2.5 rounded bg-[#07090D] border border-white/15 font-mono-tabular text-sm tracking-widest text-[#F3EAD8] placeholder:text-stone-600 uppercase focus:outline-none focus:border-amber-500/80"
                      />
                      <button
                        type="submit"
                        disabled={busy || joinCode.length < 6}
                        className="px-4 py-2.5 rounded bg-[#1B202B] hover:bg-slate-700 border border-white/15 text-white font-semibold text-sm transition-colors disabled:opacity-40 whitespace-nowrap"
                      >
                        Join Room
                      </button>
                    </form>
                  </div>
                )}
              </div>
            )}

            {selectedMenu === 'rules' && (
              <div className="space-y-2.5 text-xs sm:text-sm text-stone-300 leading-relaxed">
                <p>
                  <strong className="text-amber-300">1. Blind Stat Lineups:</strong> Every round deals 5 mystery cards across official 1946–present NBA seasons (PG, SG, SF, PF, C, 6th Man).
                </p>
                <p>
                  <strong className="text-amber-300">2. Sneaky Packs:</strong> Expect roleplayer minefields, near-identical stat twins, and masked <span className="font-mono-tabular text-amber-300">?</span> stats—including hidden 3P% on pre-1979 cards.
                </p>
                <p>
                  <strong className="text-amber-300">3. Two-Stage Reveal:</strong> Both players pick blind, reveal their drafted cards, then uncover the remaining cards before moving on.
                </p>
              </div>
            )}
          </section>
        </div>
      </main>

      {/* Subtle Footer Hint */}
      <footer className="relative z-10 max-w-6xl w-full mx-auto px-6 pb-5 pt-2">
        <p className="text-xs text-stone-400">
          6 Positions (PG · SG · SF · PF · C · 6th Man) · Alternating First Pick · 0–5 Masked Stats · Use Arrow Keys or Click
        </p>
      </footer>
    </div>
  );
};
