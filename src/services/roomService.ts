import {
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { generateDraftPacks } from '../engine/packGenerator';
import type { DraftRoom, RoundPickPair } from '../types/game';
import { db, handleFirestoreError, OperationType } from './firebase';

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return code;
}

export function sanitizeDisplayName(name: string): string {
  const trimmed = name.trim().replace(/\s+/g, ' ');
  return trimmed.slice(0, 24);
}

export function normalizeRoomCode(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

export function buildEmptyPicks(): RoundPickPair[] {
  return Array.from({ length: 6 }, () => ({
    hostCardIndex: null,
    guestCardIndex: null,
  }));
}

export async function createOnlineRoom(hostUid: string, rawHostName: string): Promise<string> {
  const hostName = sanitizeDisplayName(rawHostName);
  if (!hostName) {
    throw new Error('Enter your player name before creating a room.');
  }

  const roomCode = generateRoomCode();
  const path = `rooms/${roomCode}`;
  const packSeed = Math.floor(Math.random() * 1_000_000_000) + 1;
  const simSeed = Math.floor(Math.random() * 1_000_000_000) + 1;

  const newRoom: DraftRoom = {
    roomCode,
    hostUid,
    guestUid: null,
    hostName,
    guestName: null,
    status: 'waiting',
    currentRoundIndex: 0,
    firstPicker: 'host',
    activeTurnUid: hostUid,
    roundPacks: generateDraftPacks(packSeed),
    picks: buildEmptyPicks(),
    revealStage: 'hidden',
    reactions: { host: null, guest: null },
    simSeed,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'rooms', roomCode), newRoom);
    return roomCode;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function joinOnlineRoom(
  rawCode: string,
  guestUid: string,
  rawGuestName: string
): Promise<void> {
  const roomCode = normalizeRoomCode(rawCode);
  const guestName = sanitizeDisplayName(rawGuestName);
  if (!guestName) {
    throw new Error('Enter your player name before joining a room.');
  }
  if (!/^[A-Z0-9]{6}$/.test(roomCode)) {
    throw new Error('Room code must be 6 letters or numbers.');
  }

  const path = `rooms/${roomCode}`;
  const roomRef = doc(db, 'rooms', roomCode);

  let snap;
  try {
    snap = await getDoc(roomRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (!snap.exists()) {
    throw new Error(`No active room found for code ${roomCode}.`);
  }

  const existing = snap.data() as DraftRoom;
  if (existing.hostUid === guestUid) {
    return; // Rejoining own hosted room
  }
  if (existing.guestUid === guestUid) {
    return; // Rejoining as existing guest
  }
  if (existing.status !== 'waiting' || existing.guestUid !== null) {
    throw new Error(`Room ${roomCode} already has two players.`);
  }

  try {
    await updateDoc(roomRef, {
      guestUid,
      guestName,
      status: 'drafting',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeToRoom(
  roomCode: string,
  onRoom: (room: DraftRoom | null) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `rooms/${roomCode}`;
  return onSnapshot(
    doc(db, 'rooms', roomCode),
    (snapshot) => {
      if (!snapshot.exists()) {
        onRoom(null);
        return;
      }
      onRoom(snapshot.data() as DraftRoom);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function updateOnlineRoom(
  roomCode: string,
  updates: Partial<
    Pick<
      DraftRoom,
      | 'picks'
      | 'activeTurnUid'
      | 'revealStage'
      | 'currentRoundIndex'
      | 'firstPicker'
      | 'status'
      | 'reactions'
    >
  >
): Promise<void> {
  const path = `rooms/${roomCode}`;
  try {
    await updateDoc(doc(db, 'rooms', roomCode), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteWaitingRoom(roomCode: string): Promise<void> {
  const path = `rooms/${roomCode}`;
  try {
    await deleteDoc(doc(db, 'rooms', roomCode));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
