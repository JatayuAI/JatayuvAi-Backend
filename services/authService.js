import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import * as userModel from '../models/userModel.js';
import * as smsProvider from './smsProvider.js';
import * as emailProvider from './emailProvider.js';
import * as otpStore from './otpStore.js';
import supabase from './supabaseClient.js';
import * as tokenService from './tokenService.js';

const JWT_SECRET = process.env.JWT_SECRET || 'replace_this_secret_in_prod';
const JWT_EXPIRES_IN = '7d';

const serviceResult = (success, message, result = null) => ({ success, message, result });

const generateOtp = () => Math.floor(100000 + Math.random() * 900000);

export const sendOtp = async ({ phone, email, ip, userAgent } = {}) => {
  if ((phone && email) || (!phone && !email)) return serviceResult(false, 'Provide either phone or email');

  let user = null;
  let contactType = null;
  let contactVal = null;


  if (phone) {
    contactType = 'phone';
    contactVal = phone;
  } else {
    contactType = 'email';
    contactVal = email;
  }

  // rate limit by sends per day (contact level)
  if (!(await userModel.canSendOtpForContact(contactType, contactVal, 10))) {
    return serviceResult(false, 'Send rate limited');
  }

  const otp = generateOtp();
  // store OTP in Redis (or memory) with TTL 300s
  await otpStore.setOtp(contactType, contactVal, otp, 300);
  // record send attempt at contact-level (in-memory or DB)
  await userModel.recordSendAttemptForContact(contactType, contactVal);

  // persist OTP audit (do NOT store plaintext OTP) when supabase enabled
  if (supabase) {
    try {
      const otpHash = otp ? crypto.createHash('sha256').update(String(otp)).digest('hex') : null;
      await supabase.from('otp_audit').insert([{ user_id: null, contact_type: contactType, contact_value: contactVal, otp_hash: otpHash, method: contactType === 'phone' ? 'sms' : 'email', expires_at: new Date(Date.now() + 300 * 1000).toISOString(), ip: ip || null, user_agent: userAgent || null }]);
    } catch (err) {
      console.error('persist otp_audit error', err);
    }
  }

  try {
    if (contactType === 'phone') {
      await smsProvider.sendSms(contactVal, `Your JatayuvAI Login OTP is ${otp}`);
    } else {
      await emailProvider.sendEmail(contactVal, 'JatayuvAI Login OTP', `Your JatayuvAI Login OTP is ${otp}`);
    }
  } catch (err) {
    console.error('send provider error', err);
  }

  const existingUser = phone ? await userModel.getUserByPhone(phone) : await userModel.getUserByEmail(email);
  const result = { userId: existingUser ? existingUser.id : null };
  if (process.env.NODE_ENV !== 'production') {
    result.otp = otp;
  }
  return serviceResult(true, 'OTP sent', result);
};

export const verifyOtp = async ({ userId, contact, otp, ip, userAgent } = {}) => {
  if (!contact || !otp) return serviceResult(false, 'contact_and_otp_required');

  // contact is either phone or email value; check otpStore
  const contactType = contact.includes('@') ? 'email' : 'phone';

  // enforce verify attempt limits at contact level
  const attempt = await userModel.recordVerifyAttemptForContact(contactType, contact, 5, 15);
  if (!attempt.ok) return serviceResult(false, 'Verify locked');

  const stored = await otpStore.getOtp(contactType, contact);
  if (!stored) return serviceResult(false, 'No OTP found');
  if (String(stored) !== String(otp)) return serviceResult(false, 'Invalid OTP');

  // consume OTP
  await otpStore.delOtp(contactType, contact);

  // upsert user: if exists return else create
  let user = (contactType === 'phone') ? await userModel.getUserByPhone(contact) : await userModel.getUserByEmail(contact);
  if (!user) {
    // create minimal user record for now
    user = (contactType === 'phone') ? await userModel.createOrGetUserByPhone(contact) : await userModel.createOrGetUserByEmail(contact);
  }

  // reset attempts on success
  if (contactType === 'phone') await userModel.resetVerifyAttempts(user.id); else await userModel.resetVerifyAttemptsForContact(contactType, contact);

  // record verify attempt in DB when supabase enabled
  if (supabase) {
    try {
      await supabase.from('verify_attempts').insert([{ user_id: user.id, contact_type: contactType, contact_value: contact, success: true, ip: ip || null, user_agent: userAgent || null }]);
    } catch (err) {
      console.error('persist verify_attempts error', err);
    }
  }

  // mark verified flag locally (in DB this will be persisted)
  //if (contactType === 'phone') user.phone = contact, user.is_phone_verified = true; else user.email = contact, user.is_email_verified = true;
  
  const payload = { sub: user.id, phone: user.phone, email: user.email };
  // issue access token and refresh token
  const accessToken = tokenService.signAccessToken(payload);
  const refreshToken = await tokenService.createRefreshToken(user.id);
  return serviceResult(true, 'otp_verified', { token: accessToken, refreshToken, user });
};

export const verifyToken = (token) => {
  const v = tokenService.verifyAccessToken(token);
  if (v.ok) return serviceResult(true, 'Token valid', { payload: v.payload });
  return serviceResult(false, 'Invalid or expired token');
};

export const refreshAccessToken = async ({ refreshToken } = {}) => {
  if (!refreshToken) return serviceResult(false, 'Refresh token required');
  const validation = await tokenService.validateRefreshToken(refreshToken);
  if (!validation.ok) return serviceResult(false, 'Invalid refresh token');
  const userId = validation.userId;
  const user = await userModel.getUserById(userId);
  if (!user) return serviceResult(false, 'User not found');
  const payload = { sub: user.id, phone: user.phone, email: user.email };
  const accessToken = tokenService.signAccessToken(payload);
  // rotate refresh token: issue a new one and revoke the old
  const newRefresh = await tokenService.rotateRefreshToken(refreshToken, user.id);
  return serviceResult(true, 'Token refreshed', { token: accessToken, refreshToken: newRefresh });
};

export const revokeRefreshToken = async ({ refreshToken } = {}) => {
  if (!refreshToken) return serviceResult(false, 'Refresh token required');
  await tokenService.revokeRefreshTokenByHash(refreshToken);
  return serviceResult(true, 'Refresh token revoked');
};

export default { sendOtp, verifyOtp, verifyToken };
