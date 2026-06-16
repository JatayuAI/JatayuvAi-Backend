import { createClient } from 'redis';

let redisClient = null;
const redisUrl = process.env.REDIS_URL || null;
if (redisUrl) {
  try {
    redisClient = createClient({ url: redisUrl });
    redisClient.connect().catch((err) => { console.error('redis connect error', err); redisClient = null; });
  } catch (err) {
    console.error('redis init error', err);
    redisClient = null;
  }
}

const memorySend = new Map();
const memoryVerify = new Map();

const sendKey = (type, val) => `send:${type}:${val}`;
const verifyKey = (type, val) => `verify:${type}:${val}`;

export const recordSendAttempt = async (type, val) => {
  const key = sendKey(type, val);
  const now = Date.now();
  if (redisClient) {
    // use Redis list with TTL 24h (LPUSH + EXPIRE)
    try {
      await redisClient.lPush(key, String(now));
      await redisClient.expire(key, 24 * 60 * 60);
      const len = await redisClient.lLen(key);
      return Number(len);
    } catch (err) {
      console.error('redis recordSendAttempt error', err);
    }
  }
  const arr = memorySend.get(key) || [];
  arr.push(now);
  const dayAgo = now - 24 * 60 * 60 * 1000;
  const filtered = arr.filter(ts => ts >= dayAgo);
  memorySend.set(key, filtered);
  return filtered.length;
};

export const getSendCount = async (type, val) => {
  const key = sendKey(type, val);
  if (redisClient) {
    try {
      const len = await redisClient.lLen(key);
      return Number(len || 0);
    } catch (err) {
      console.error('redis getSendCount error', err);
    }
  }
  const arr = memorySend.get(key) || [];
  const now = Date.now();
  const dayAgo = now - 24 * 60 * 60 * 1000;
  return arr.filter(ts => ts >= dayAgo).length;
};

export const recordVerifyAttempt = async (type, val, maxAttempts = 5, lockMinutes = 15) => {
  const key = verifyKey(type, val);
  if (redisClient) {
    try {
      const cnt = await redisClient.incr(key);
      if (cnt === 1) await redisClient.expire(key, lockMinutes * 60);
      if (cnt > maxAttempts) return { ok: false, reason: 'locked' };
      return { ok: true, remaining: maxAttempts - cnt };
    } catch (err) {
      console.error('redis recordVerifyAttempt error', err);
    }
  }
  const entry = memoryVerify.get(key) || { count: 0, lockedUntil: null };
  if (entry.lockedUntil && Date.now() < entry.lockedUntil) return { ok: false, reason: 'locked' };
  entry.count = (entry.count || 0) + 1;
  if (entry.count >= maxAttempts) {
    entry.lockedUntil = Date.now() + lockMinutes * 60 * 1000;
    entry.count = 0;
    memoryVerify.set(key, entry);
    return { ok: false, reason: 'locked' };
  }
  memoryVerify.set(key, entry);
  return { ok: true, remaining: maxAttempts - entry.count };
};

export const resetVerifyAttempts = async (type, val) => {
  const key = verifyKey(type, val);
  if (redisClient) {
    try { await redisClient.del(key); return true; } catch (err) { console.error('redis resetVerifyAttempts', err); }
  }
  memoryVerify.set(key, { count: 0, lockedUntil: null });
  return true;
};

export default { recordSendAttempt, getSendCount, recordVerifyAttempt, resetVerifyAttempts };
