// Room storage. Uses Upstash Redis when its env vars are present; otherwise an
// in-memory map (local development only — not shared between serverless instances).
import { Redis } from '@upstash/redis';
import type { StoredRoom } from './rules.js';

const ROOM_TTL_SECONDS = 6 * 60 * 60; // rooms expire 6h after their last move

export interface Loaded {
  version: number;
  rec: StoredRoom;
}

export interface RoomStore {
  getVersion(code: string): Promise<number | null>;
  load(code: string): Promise<Loaded | null>;
  create(code: string, rec: StoredRoom): Promise<boolean>;
  /** Saves only if the room is still at `expected` version. */
  compareAndSet(code: string, expected: number, rec: StoredRoom): Promise<boolean>;
  remove(code: string): Promise<void>;
}

const roomKey = (code: string) => `room:${code}`;
const versionKey = (code: string) => `room:${code}:v`;

// KEYS[1]=room KEYS[2]=version ARGV[1]=json ARGV[2]=ttl
const CREATE_SCRIPT = `
if redis.call('EXISTS', KEYS[1]) == 1 then return 0 end
redis.call('SET', KEYS[1], ARGV[1], 'EX', ARGV[2])
redis.call('SET', KEYS[2], '1', 'EX', ARGV[2])
return 1`;

// KEYS[1]=room KEYS[2]=version ARGV[1]=expected ARGV[2]=json ARGV[3]=ttl
const CAS_SCRIPT = `
if redis.call('GET', KEYS[2]) ~= ARGV[1] then return 0 end
redis.call('SET', KEYS[1], ARGV[2], 'EX', ARGV[3])
redis.call('SET', KEYS[2], tostring(tonumber(ARGV[1]) + 1), 'EX', ARGV[3])
return 1`;

class UpstashStore implements RoomStore {
  constructor(private redis: Redis) {}

  async getVersion(code: string) {
    const v = await this.redis.get<string>(versionKey(code));
    return v === null ? null : Number(v);
  }

  async load(code: string) {
    const [json, v] = await this.redis.mget<(string | null)[]>(roomKey(code), versionKey(code));
    if (json === null || v === null) return null;
    return { version: Number(v), rec: JSON.parse(json) as StoredRoom };
  }

  async create(code: string, rec: StoredRoom) {
    const ok = await this.redis.eval(
      CREATE_SCRIPT,
      [roomKey(code), versionKey(code)],
      [JSON.stringify(rec), String(ROOM_TTL_SECONDS)]
    );
    return Number(ok) === 1;
  }

  async compareAndSet(code: string, expected: number, rec: StoredRoom) {
    const ok = await this.redis.eval(
      CAS_SCRIPT,
      [roomKey(code), versionKey(code)],
      [String(expected), JSON.stringify(rec), String(ROOM_TTL_SECONDS)]
    );
    return Number(ok) === 1;
  }

  async remove(code: string) {
    await this.redis.del(roomKey(code), versionKey(code));
  }
}

class MemoryStore implements RoomStore {
  private rooms = new Map<string, { version: number; json: string; expires: number }>();

  private entry(code: string) {
    const e = this.rooms.get(code);
    if (e && e.expires < Date.now()) {
      this.rooms.delete(code);
      return undefined;
    }
    return e;
  }

  async getVersion(code: string) {
    return this.entry(code)?.version ?? null;
  }

  async load(code: string) {
    const e = this.entry(code);
    return e ? { version: e.version, rec: JSON.parse(e.json) as StoredRoom } : null;
  }

  async create(code: string, rec: StoredRoom) {
    if (this.entry(code)) return false;
    this.rooms.set(code, { version: 1, json: JSON.stringify(rec), expires: Date.now() + ROOM_TTL_SECONDS * 1000 });
    return true;
  }

  async compareAndSet(code: string, expected: number, rec: StoredRoom) {
    const e = this.entry(code);
    if (!e || e.version !== expected) return false;
    this.rooms.set(code, {
      version: expected + 1,
      json: JSON.stringify(rec),
      expires: Date.now() + ROOM_TTL_SECONDS * 1000,
    });
    return true;
  }

  async remove(code: string) {
    this.rooms.delete(code);
  }
}

let cached: RoomStore | null = null;

export function getStore(): RoomStore {
  if (cached) return cached;
  // Vercel's Upstash integration may expose either naming scheme.
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (url && token) {
    cached = new UpstashStore(new Redis({ url, token, automaticDeserialization: false }));
  } else if (process.env.VERCEL) {
    throw new Error(
      'Online rooms are not set up: connect an Upstash Redis database to this Vercel project and redeploy.'
    );
  } else {
    cached = new MemoryStore();
  }
  return cached;
}
