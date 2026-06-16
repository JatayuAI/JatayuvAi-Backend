import fetch from 'node-fetch';
import * as otpStore from '../services/otpStore.js';

const base = process.env.BASE_URL || 'http://localhost:3000';

const phone = '7777799999';

(async () => {
  console.log('starting auth flow test...');
  const sendRes = await fetch(`${base}/send-otp`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ phone }) });
  const sendJson = await sendRes.json();
  console.log('send result', sendJson);
  // prefer OTP returned in send response (dev-only), else read from otpStore
  let otp = sendJson.result?.otp || null;
  if (!otp) {
    otp = await otpStore.getOtp('phone', phone);
  }
  console.log('using otp:', otp);
  const verifyRes = await fetch(`${base}/verify-otp`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contact: phone, otp }) });
  const verifyJson = await verifyRes.json();
  console.log('verify result', verifyJson);
  if (!verifyJson.success) return process.exit(1);
  const refreshRes = await fetch(`${base}/refresh`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken: verifyJson.result.refreshToken }) });
  const refreshJson = await refreshRes.json();
  console.log('refresh result', refreshJson);
  const logoutRes = await fetch(`${base}/logout`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken: verifyJson.result.refreshToken }) });
  const logoutJson = await logoutRes.json();
  console.log('logout result', logoutJson);
  process.exit(0);
})();
