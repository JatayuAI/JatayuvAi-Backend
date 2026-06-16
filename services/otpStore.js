import { createClient } from 'redis';

// Try to create Redis client if REDIS_URL is provided, else fallback to memory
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

// In-memory fallback
const memoryStore = new Map();

const keyFor = (type, id) => `${type}:${id}`;

export const setOtp = async (type, id, otp, ttlSeconds = 300) => {
  const key = keyFor(type, id);
  if (redisClient) {
    await redisClient.set(key, String(otp), { EX: ttlSeconds });
    return true;
  }
  const expiresAt = Date.now() + ttlSeconds * 1000;
  memoryStore.set(key, { otp: String(otp), expiresAt });
  return true;
};

export const getOtp = async (type, id) => {
  const key = keyFor(type, id);
  if (redisClient) {
    const val = await redisClient.get(key);
    return val;
  }
  const entry = memoryStore.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) { memoryStore.delete(key); return null; }
  return entry.otp;
};

export const delOtp = async (type, id) => {
  const key = keyFor(type, id);
  if (redisClient) {
    await redisClient.del(key);
    return true;
  }
  memoryStore.delete(key);
  return true;
};

export default { setOtp, getOtp, delOtp };
