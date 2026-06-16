import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import supabase from './supabaseClient.js';

const ACCESS_TOKEN_SECRET = process.env.JWT_SECRET || 'replace_this_secret_in_prod';
const ACCESS_TOKEN_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '15m';
const REFRESH_TOKEN_EXPIRES_DAYS = parseInt(process.env.REFRESH_TOKEN_EXPIRES_DAYS || '30', 10);

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

// in-memory fallback store for refresh tokens when supabase isn't configured
const memoryRefresh = new Map();

export const signAccessToken = (payload) => {
  return jwt.sign(payload, ACCESS_TOKEN_SECRET, { expiresIn: ACCESS_TOKEN_EXPIRES_IN });
};

export const verifyAccessToken = (token) => {
  try {
    return { ok: true, payload: jwt.verify(token, ACCESS_TOKEN_SECRET) };
  } catch (err) {
    return { ok: false, error: err };
  }
};

export const createRefreshToken = async (userId) => {
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(token);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + REFRESH_TOKEN_EXPIRES_DAYS * 24 * 60 * 60 * 1000);

  if (supabase) {
    try {
      await supabase.from('refresh_tokens').insert([{ user_id: userId, token_hash: tokenHash, expires_at: expiresAt.toISOString() }]);
    } catch (err) {
      console.error('supabase insert refresh token error', err);
    }
  } else {
    memoryRefresh.set(tokenHash, { userId, expiresAt: expiresAt.toISOString(), revoked: false });
  }

  return token;
};

export const rotateRefreshToken = async (oldToken, userId) => {
  const newToken = await createRefreshToken(userId);
  const oldHash = hashToken(oldToken);
  if (supabase) {
    try {
      await supabase.from('refresh_tokens').update({ revoked: true }).eq('token_hash', oldHash);
    } catch (err) {
      console.error('supabase revoke old refresh token error', err);
    }
  } else {
    const entry = memoryRefresh.get(oldHash);
    if (entry) entry.revoked = true;
  }
  return newToken;
};

export const revokeRefreshTokenByHash = async (token) => {
  const tokenHash = hashToken(token);
  if (supabase) {
    try {
      const { error } = await supabase.from('refresh_tokens').update({ revoked: true }).eq('token_hash', tokenHash);
      if (error) console.error('supabase revoke error', error);
    } catch (err) {
      console.error('supabase revoke refresh token error', err);
    }
  } else {
    const entry = memoryRefresh.get(tokenHash);
    if (entry) entry.revoked = true;
  }
};

export const validateRefreshToken = async (token) => {
  const tokenHash = hashToken(token);
  if (!supabase) {
    const entry = memoryRefresh.get(tokenHash);
    if (!entry) return { ok: false, reason: 'not_found' };
    if (entry.revoked) return { ok: false, reason: 'revoked' };
    if (new Date(entry.expiresAt) < new Date()) return { ok: false, reason: 'expired' };
    return { ok: true, userId: entry.userId };
  }
  try {
    const { data, error } = await supabase.from('refresh_tokens').select('*').eq('token_hash', tokenHash).limit(1).maybeSingle();
    if (error) return { ok: false, error };
    if (!data) return { ok: false, reason: 'not_found' };
    if (data.revoked) return { ok: false, reason: 'revoked' };
    if (new Date(data.expires_at) < new Date()) return { ok: false, reason: 'expired' };
    return { ok: true, userId: data.user_id };
  } catch (err) {
    console.error('validateRefreshToken error', err);
    return { ok: false, error: err };
  }
};

export default { signAccessToken, verifyAccessToken, createRefreshToken, validateRefreshToken, revokeRefreshTokenByHash };
