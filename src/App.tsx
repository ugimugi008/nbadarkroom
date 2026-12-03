import { useCallback, useEffect, useRef, useState } from 'react';
import { DraftArena } from './components/DraftArena';
import { DraftRecapView } from './components/DraftRecapView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LobbyScreen } from './components/LobbyScreen';
import { WaitingRoomScreen } from './components/WaitingRoomScreen';
import { pickCpuCardIndex } from './engine/cpuPicker';
import { DRAFT_ROUNDS, generateDraftPacks } from './engine/packGenerator';
import {
  buildEmptyPicks,
  createOnlineRoom,
  fetchRoom,
  getRememberedRoom,
  joinOnlineRoom,
  leaveOnlineRoom,
  normalizeRoomCode,
  rememberActiveRoom,
  sanitizeDisplayName,
  sendRoomAction,
  subscribeToRoom,
  type RoomAction,
  type RoomSnapshot,
} from './services/roomService';
import type { DraftRoom, PlayerSide } from './types/game';
import { blacktopAudio } from './utils/audio';

const CPU_UID = 'cpu-opponent';
const SOLO_UID = 'local-player';

function createSoloRoom(playerName: string): DraftRoom {
  const packSeed = Math.floor(Math.random() * 1_000_000_000) + 1;
  const simSeed = Math.floor(Math.random() * 1_000_000_000) + 1;
  return {
    roomCode: 'SOLOCPU',
    hostUid: SOLO_UID,
    guestUid: CPU_UID,
    hostName: sanitizeDisplayName(playerName) || 'Player 1',
    guestName: 'Darkroom CPU',
    status: 'drafting',
    currentRoundIndex: 0,
    firstPicker: 'host',
    activeTurnUid: SOLO_UID,
    roundPacks: generateDraftPacks(packSeed),
    picks: buildEmptyPicks(),
    revealStage: 'hidden',
    reactions: { host: null, guest: null },
    simSeed,
  };
}

function DarkroomApp() {
  const [playerName, setPlayerName] = useState<string>(() => {
    try {
      return window.localStorage.getItem('nba_darkroom_player_name') || 'Player 1';
    } catch {
      return 'Player 1';
    }
  });
  const [busy, setBusy] = useState(false);
  const [lobbyError, setLobbyError] = useState<string | null>(null);

  const [soloRoom, setSoloRoom] = useState<DraftRoom | null>(null);
  const [onlineRoomCode, setOnlineRoomCode] = useState<string | null>(null);
  const [onlineSnap, setOnlineSnap] = useState<RoomSnapshot | null>(null);
  const [connectionIssue, setConnectionIssue] = useState<string | null>(null);
  const pushSnapRef = useRef<((snap: RoomSnapshot) => void) | null>(null);
  const [initialJoinCode] = useState<string>(() =>
    normalizeRoomCode(new URLSearchParams(window.location.search).get('room') ?? '')
  );
  const onlineRoom = onlineSnap?.room ?? null;

  const [cpuThinking, setCpuThinking] = useState(false);
  const [muted, setMuted] = useState(false);
  const [useTeamColors, setUseTeamColors] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('nba_darkroom_team_colors') === 'true';
    } catch {
      return false;
    }
  });

  const activeRoom = soloRoom ?? onlineRoom;
  const isSoloCpu = soloRoom !== null;

  // Sync body state attribute for accessibility & browser verification
  useEffect(() => {
    if (!activeRoom) {
      document.body.dataset.state = 'title';
    } else if (activeRoom.status === 'finished') {
      document.body.dataset.state = 'gameover';
    } else {
      document.body.dataset.state = 'playing';
    }
  }, [activeRoom]);

  // Remember the player's name between visits
  useEffect(() => {
    try {
      window.localStorage.setItem('nba_darkroom_player_name', playerName);
    } catch {
      // ignore
    }
  }, [playerName]);

  // After a refresh, drop back into the online room this browser was playing in
  useEffect(() => {
    const remembered = getRememberedRoom();
    if (!remembered) return;
    let cancelled = false;
    fetchRoom(remembered)
      .then((res) => {
        if (cancelled || 'unchanged' in res || res.room.status === 'finished') {
          rememberActiveRoom(null);
          return;
        }
        setOnlineSnap(res);
        setOnlineRoomCode(remembered);
      })
      .catch(() => rememberActiveRoom(null));
    return () => {
      cancelled = true;
    };
  }, []);

  // Support ?autostart=1 for instant solo draft entry
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1' && !soloRoom && !onlineRoomCode) {
      setSoloRoom(createSoloRoom('Player 1'));
    }
  }, [soloRoom, onlineRoomCode]);

  // Poll the active online room for the other player's moves
  useEffect(() => {
    if (!onlineRoomCode) return;
    const sub = subscribeToRoom(
      onlineRoomCode,
      (snap) => setOnlineSnap(snap),
      (message) => {
        rememberActiveRoom(null);
        setLobbyError(message);
        setOnlineRoomCode(null);
        setOnlineSnap(null);
        setConnectionIssue(null);
      },
      setConnectionIssue
    );
    pushSnapRef.current = sub.push;
    return () => {
      sub.stop();
      pushSnapRef.current = null;
    };
  }, [onlineRoomCode]);

  // Trigger CPU turn automatically in Solo mode
  useEffect(() => {
    if (!soloRoom || soloRoom.status !== 'drafting' || soloRoom.revealStage !== 'hidden') {
      setCpuThinking(false);
      return;
    }
    if (soloRoom.activeTurnUid !== CPU_UID) {
      setCpuThinking(false);
      return;
    }

    setCpuThinking(true);
    const timer = window.setTimeout(() => {
      setSoloRoom((prev) => {
        if (!prev || prev.status !== 'drafting' || prev.activeTurnUid !== CPU_UID) {
          return prev;
        }
        const rIdx = prev.currentRoundIndex;
        const currentPair = prev.picks[rIdx];
        const cpuChoice = pickCpuCardIndex(
          prev.roundPacks[rIdx],
          currentPair.hostCardIndex,
          prev.simSeed + rIdx * 97
        );

        const nextPicks = prev.picks.map((p, idx) =>
          idx === rIdx ? { ...p, guestCardIndex: cpuChoice } : p
        );

        const bothPicked = nextPicks[rIdx].hostCardIndex !== null;
        if (bothPicked) {
          blacktopAudio.playCardReveal();
          return {
            ...prev,
            picks: nextPicks,
            activeTurnUid: null,
            revealStage: 'chosen_revealed',
          };
        }

        blacktopAudio.playCardPick();
        return {
          ...prev,
          picks: nextPicks,
          activeTurnUid: SOLO_UID,
        };
      });
      setCpuThinking(false);
    }, 650);

    return () => window.clearTimeout(timer);
  }, [soloRoom]);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      blacktopAudio.setMuted(next);
      return next;
    });
  }, []);

  const handleToggleTeamColors = useCallback(() => {
    setUseTeamColors((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('nba_darkroom_team_colors', String(next));
      } catch {
        // Ignore storage errors in restricted iframes
      }
      return next;
    });
  }, []);

  const handleStartSolo = useCallback(() => {
    const clean = sanitizeDisplayName(playerName);
    if (!clean) {
      setLobbyError('Please enter your player name before starting.');
      return;
    }
    setLobbyError(null);
    blacktopAudio.playCardPick();
    setSoloRoom(createSoloRoom(clean));
  }, [playerName]);

  const enterOnlineRoom = (snap: RoomSnapshot) => {
    setOnlineSnap(snap);
    setOnlineRoomCode(snap.room.roomCode);
    rememberActiveRoom(snap.room.roomCode);
    if (window.location.search) {
      window.history.replaceState(null, '', window.location.pathname);
    }
  };

  const handleCreateRoom = async () => {
    setLobbyError(null);
    setBusy(true);
    try {
      enterOnlineRoom(await createOnlineRoom(playerName));
    } catch (err) {
      setLobbyError(err instanceof Error ? err.message : 'Could not create room.');
    } finally {
      setBusy(false);
    }
  };

  const handleJoinRoom = async (code: string) => {
    setLobbyError(null);
    setBusy(true);
    try {
      enterOnlineRoom(await joinOnlineRoom(code, playerName));
    } catch (err) {
      setLobbyError(err instanceof Error ? err.message : 'Could not join room.');
    } finally {
      setBusy(false);
    }
  };

  const sendOnline = async (action: RoomAction) => {
    if (!onlineRoomCode) return;
    try {
      const snap = await sendRoomAction(onlineRoomCode, action);
      pushSnapRef.current?.(snap);
      setConnectionIssue(null);
    } catch (err) {
      setConnectionIssue(err instanceof Error ? err.message : 'Move failed, try again.');
    }
  };

  // Online rooms use 'host' / 'guest' as the public player ids.
  const mySide: PlayerSide = isSoloCpu ? 'host' : onlineSnap?.side ?? 'host';
  const myUid = isSoloCpu ? SOLO_UID : mySide;

  const handleSelectCard = async (cardIndex: number) => {
    if (!activeRoom || activeRoom.revealStage !== 'hidden') return;
    if (activeRoom.activeTurnUid !== myUid) return;

    const rIdx = activeRoom.currentRoundIndex;
    const currentPair = activeRoom.picks[rIdx];
    const isTaken =
      currentPair.hostCardIndex === cardIndex ||
      currentPair.guestCardIndex === cardIndex;
    if (isTaken) return;

    const updatedPair =
      mySide === 'host'
        ? { ...currentPair, hostCardIndex: cardIndex }
        : { ...currentPair, guestCardIndex: cardIndex };

    const nextPicks = activeRoom.picks.map((p, idx) =>
      idx === rIdx ? updatedPair : p
    );

    const bothPicked =
      updatedPair.hostCardIndex !== null && updatedPair.guestCardIndex !== null;

    const nextTurnUid = bothPicked
      ? null
      : mySide === 'host'
        ? activeRoom.guestUid
        : activeRoom.hostUid;

    const nextRevealStage = bothPicked ? 'chosen_revealed' : 'hidden';

    if (bothPicked) blacktopAudio.playCardReveal();
    else blacktopAudio.playCardPick();

    if (isSoloCpu) {
      setSoloRoom((prev) =>
        prev
          ? {
              ...prev,
              picks: nextPicks,
              activeTurnUid: nextTurnUid,
              revealStage: nextRevealStage,
            }
          : prev
      );
    } else {
      await sendOnline({ type: 'pick', round: rIdx, cardIndex });
    }
  };

  const handleRevealRemaining = async () => {
    if (!activeRoom || activeRoom.revealStage !== 'chosen_revealed') return;
    blacktopAudio.playCardReveal();
    if (isSoloCpu) {
      setSoloRoom((prev) =>
        prev ? { ...prev, revealStage: 'all_revealed' } : prev
      );
    } else {
      await sendOnline({ type: 'reveal', round: activeRoom.currentRoundIndex });
    }
  };

  const handleAdvanceRound = async () => {
    if (!activeRoom || activeRoom.revealStage !== 'all_revealed') return;
    const nextIdx = activeRoom.currentRoundIndex + 1;

    if (nextIdx >= DRAFT_ROUNDS.length) {
      blacktopAudio.playCardReveal();
      if (isSoloCpu) {
        setSoloRoom((prev) =>
          prev ? { ...prev, status: 'finished' } : prev
        );
      } else {
        await sendOnline({ type: 'advance', round: activeRoom.currentRoundIndex });
      }
      return;
    }

    // Alternate first picker each round
    const nextFirst: PlayerSide = nextIdx % 2 === 0 ? 'host' : 'guest';
    const nextActiveTurnUid =
      nextFirst === 'host' ? activeRoom.hostUid : activeRoom.guestUid;

    blacktopAudio.playCardPick();
    if (isSoloCpu) {
      setSoloRoom((prev) =>
        prev
          ? {
              ...prev,
              currentRoundIndex: nextIdx,
              firstPicker: nextFirst,
              activeTurnUid: nextActiveTurnUid,
              revealStage: 'hidden',
              reactions: { host: null, guest: null },
            }
          : prev
      );
    } else {
      await sendOnline({ type: 'advance', round: activeRoom.currentRoundIndex });
    }
  };

  const handleSendReaction = async (chip: string) => {
    if (!activeRoom || activeRoom.status !== 'drafting') return;
    const nextReactions = {
      ...activeRoom.reactions,
      [mySide]: chip,
    };
    if (isSoloCpu) {
      setSoloRoom((prev) =>
        prev ? { ...prev, reactions: nextReactions } : prev
      );
    } else {
      await sendOnline({ type: 'react', chip });
    }
  };

  const handleExitMatch = async () => {
    if (onlineRoom && onlineRoom.status === 'waiting' && mySide === 'host') {
      await leaveOnlineRoom(onlineRoom.roomCode).catch(() => {});
    }
    rememberActiveRoom(null);
    setSoloRoom(null);
    setOnlineRoomCode(null);
    setOnlineSnap(null);
    setConnectionIssue(null);
    setLobbyError(null);
  };

  const handleRematch = () => {
    if (isSoloCpu) {
      setSoloRoom(createSoloRoom(playerName));
    } else {
      // Return to lobby to spin up a fresh room code for the rematch
      rememberActiveRoom(null);
      setOnlineRoomCode(null);
      setOnlineSnap(null);
    }
  };

  if (!activeRoom) {
    return (
      <LobbyScreen
        playerName={playerName}
        onChangePlayerName={setPlayerName}
        onStartSolo={handleStartSolo}
        initialJoinCode={initialJoinCode}
        onCreateRoom={handleCreateRoom}
        onJoinRoom={handleJoinRoom}
        useTeamColors={useTeamColors}
        onToggleTeamColors={handleToggleTeamColors}
        busy={busy}
        errorMsg={lobbyError}
      />
    );
  }

  const banner =
    !isSoloCpu && connectionIssue ? (
      <div
        role="status"
        className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 max-w-sm px-4 py-2 rounded-lg bg-red-950/90 border border-red-500/40 text-xs text-red-100 shadow-xl"
      >
        {connectionIssue}
      </div>
    ) : null;

  return (
    <>
      {banner}
      {renderRoom(activeRoom)}
    </>
  );

  function renderRoom(activeRoom: DraftRoom) {
  if (activeRoom.status === 'waiting') {
    return (
      <WaitingRoomScreen
        roomCode={activeRoom.roomCode}
        hostName={activeRoom.hostName}
        onCancel={handleExitMatch}
      />
    );
  }

  if (activeRoom.status === 'finished') {
    return (
      <DraftRecapView
        room={activeRoom}
        muted={muted}
        useTeamColors={useTeamColors}
        onToggleTeamColors={handleToggleTeamColors}
        onToggleMute={handleToggleMute}
        onRematch={handleRematch}
        onExitToLobby={handleExitMatch}
      />
    );
  }

  return (
    <DraftArena
      room={activeRoom}
      mySide={mySide}
      myUid={myUid}
      isSoloCpu={isSoloCpu}
      cpuThinking={cpuThinking}
      muted={muted}
      useTeamColors={useTeamColors}
      onToggleTeamColors={handleToggleTeamColors}
      onToggleMute={handleToggleMute}
      onSelectCard={handleSelectCard}
      onRevealRemaining={handleRevealRemaining}
      onAdvanceRound={handleAdvanceRound}
      onSendReaction={handleSendReaction}
      onExitMatch={handleExitMatch}
    />
  );
  }
}

export default function App() {
  return (
    <ErrorBoundary>
      <DarkroomApp />
    </ErrorBoundary>
  );
}
