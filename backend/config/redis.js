import "dotenv/config";
import { createClient } from "redis";

let lastState = null;
function logState(state, msg) {
  if (state !== lastState) {
    console.log(`[redis] ${msg}`);
    lastState = state;
  }
}

const client = createClient({
  url: process.env.REDIS_URL || "redis://127.0.0.1:6379",
  disableOfflineQueue: true,
  socket: {
    family: 0, // allow IPv4 or IPv6 (Railway private network)
    reconnectStrategy: (retries) => Math.min(retries * 200, 5000),
  },
});

client.on("ready", () => logState("up", "connected"));
client.on("error", (err) =>
  logState("down", `unavailable, falling back to DB (${err.code || err.message})`)
);

client.connect().catch(() => {});

const ready = () => client.isReady;

export async function cacheGet(key) {
  if (!ready()) return null;
  try {
    const raw = await client.get(key);
    return raw === null ? null : JSON.parse(raw);
  } catch (e) {
    console.error("[redis] get failed:", e.message);
    return null;
  }
}

export async function cacheSet(key, value, ttlSeconds) {
  if (!ready() || value === undefined || value === null) return;
  try {
    await client.set(key, JSON.stringify(value), { EX: ttlSeconds });
  } catch (e) {
    console.error("[redis] set failed:", e.message);
  }
}

export async function cacheDel(...keys) {
  if (!ready() || keys.length === 0) return;
  try {
    await client.del(keys);
  } catch (e) {
    console.error("[redis] del failed:", e.message);
  }
}

// delete everything matching a prefix, e.g. "search:*"
export async function cacheDelPattern(pattern) {
  if (!ready()) return;
  try {
    const keys = [];
    for await (const k of client.scanIterator({ MATCH: pattern, COUNT: 100 })) {
      Array.isArray(k) ? keys.push(...k) : keys.push(k); // handles both redis v4 and v5
    }
    if (keys.length) await client.del(keys);
  } catch (e) {
    console.error("[redis] delPattern failed:", e.message);
  }
}

// read-through: return cached value, otherwise run loader, cache it, return it
export async function cached(key, ttlSeconds, loader) {
  const hit = await cacheGet(key);
  if (hit !== null) {
    if (process.env.CACHE_DEBUG) console.log(`[cache] HIT  ${key}`);
    return hit;
  }
  if (process.env.CACHE_DEBUG) console.log(`[cache] MISS ${key}`);
  const data = await loader();
  await cacheSet(key, data, ttlSeconds); // null (e.g. "not found") is never cached
  return data;
}