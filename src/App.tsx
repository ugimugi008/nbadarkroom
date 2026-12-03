import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { DraftArena } from './components/DraftArena';
import { DraftRecapView } from './components/DraftRecapView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LobbyScreen } from './components/LobbyScreen';
import { WaitingRoomScreen } from './components/WaitingRoomScreen';
import { pickCpuCardIndex } from './engine/cpuPicker';
import { DRAFT_ROUNDS, generateDraftPacks } from './engine/packGenerator';
import { auth, signInWithGoogle, signOutUser } from './services/firebase';
import {
  buildEmptyPicks,
  createOnlineRoom,
  deleteWaitingRoom,
  joinOnlineRoom,
  sanitizeDisplayName,
  subscribeToRoom,
  updateOnlineRoom,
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
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [playerName, setPlayerName] = useState('Player 1');
  const [busy, setBusy] = useState(false);
  const [lobbyError, setLobbyError] = useState<string | null>(null);

  const [soloRoom, setSoloRoom] = useState<DraftRoom | null>(null);
  const [onlineRoomCode, setOnlineRoomCode] = useState<string | null>(null);
  const [onlineRoom, setOnlineRoom] = useState<DraftRoom | null>(null);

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

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      if (nextUser?.displayName && playerName === 'Player 1') {
        setPlayerName(sanitizeDisplayName(nextUser.displayName));
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, [playerName]);

  // Support ?autostart=1 for instant solo draft entry
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1' && !soloRoom && !onlineRoomCode) {
      setSoloRoom(createSoloRoom('Player 1'));
    }
  }, [soloRoom, onlineRoomCode]);

  // Subscribe to active online Firestore room when authenticated
  useEffect(() => {
    if (!onlineRoomCode || !authReady || !user) return;
    const unsub = subscribeToRoom(
      onlineRoomCode,
      (roomData) => {
        setOnlineRoom(roomData);
      },
      (err) => {
        setLobbyError(err.message);
        setOnlineRoomCode(null);
        setOnlineRoom(null);
      }
    );
    return () => unsub();
  }, [onlineRoomCode, authReady, user]);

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

  const handleSignInGoogle = async () => {
    setLobbyError(null);
    setBusy(true);
    try {
      const signedIn = await signInWithGoogle();
      if (signedIn.displayName) {
        setPlayerName(sanitizeDisplayName(signedIn.displayName));
      }
    } catch (err) {
      setLobbyError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    setOnlineRoomCode(null);
    setOnlineRoom(null);
  };

  const handleCreateRoom = async () => {
    if (!user) return;
    setLobbyError(null);
    setBusy(true);
    try {
      const code = await createOnlineRoom(user.uid, playerName);
      setOnlineRoomCode(code);
    } catch (err) {
      setLobbyError(err instanceof Error ? err.message : 'Could not create room.');
    } finally {
      setBusy(false);
    }
  };

  const handleJoinRoom = async (code: string) => {
    if (!user) return;
    setLobbyError(null);
    setBusy(true);
    try {
      await joinOnlineRoom(code, user.uid, playerName);
      setOnlineRoomCode(code.toUpperCase());
    } catch (err) {
      setLobbyError(err instanceof Error ? err.message : 'Could not join room.');
    } finally {
      setBusy(false);
    }
  };

  const myUid = isSoloCpu ? SOLO_UID : user?.uid ?? '';
  const mySide: PlayerSide =
    activeRoom && activeRoom.guestUid === myUid ? 'guest' : 'host';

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
      await updateOnlineRoom(activeRoom.roomCode, {
        picks: nextPicks,
        activeTurnUid: nextTurnUid,
        revealStage: nextRevealStage,
      });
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
      await updateOnlineRoom(activeRoom.roomCode, {
        revealStage: 'all_revealed',
      });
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
        await updateOnlineRoom(activeRoom.roomCode, {
          status: 'finished',
        });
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
      await updateOnlineRoom(activeRoom.roomCode, {
        currentRoundIndex: nextIdx,
        firstPicker: nextFirst,
        activeTurnUid: nextActiveTurnUid,
        revealStage: 'hidden',
        reactions: { host: null, guest: null },
      });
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
      await updateOnlineRoom(activeRoom.roomCode, {
        reactions: nextReactions,
      });
    }
  };

  const handleExitMatch = async () => {
    if (onlineRoom && onlineRoom.status === 'waiting' && onlineRoom.hostUid === user?.uid) {
      await deleteWaitingRoom(onlineRoom.roomCode).catch(() => {});
    }
    setSoloRoom(null);
    setOnlineRoomCode(null);
    setOnlineRoom(null);
    setLobbyError(null);
  };

  const handleRematch = () => {
    if (isSoloCpu) {
      setSoloRoom(createSoloRoom(playerName));
    } else {
      // Return to lobby to spin up a fresh room code for the rematch
      setOnlineRoomCode(null);
      setOnlineRoom(null);
    }
  };

  if (!activeRoom) {
    return (
      <LobbyScreen
        user={user}
        authReady={authReady}
        playerName={playerName}
        onChangePlayerName={setPlayerName}
        onStartSolo={handleStartSolo}
        onSignInGoogle={handleSignInGoogle}
        onSignOut={handleSignOut}
        onCreateRoom={handleCreateRoom}
        onJoinRoom={handleJoinRoom}
        useTeamColors={useTeamColors}
        onToggleTeamColors={handleToggleTeamColors}
        busy={busy}
        errorMsg={lobbyError}
      />
    );
  }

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

export default function App() {
  return (
    <ErrorBoundary>
      <DarkroomApp />
    </ErrorBoundary>
  );
}
