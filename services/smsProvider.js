// Pluggable SMS provider: Twilio if configured, else fallback to console logging
import Twilio from 'twilio';

const TWILIO_SID = process.env.TWILIO_ACCOUNT_SID || null;
const TWILIO_TOKEN = process.env.TWILIO_AUTH_TOKEN || null;
const TWILIO_FROM = process.env.TWILIO_FROM || null;

let twilioClient = null;
if (TWILIO_SID && TWILIO_TOKEN) {
  try {
    twilioClient = Twilio(TWILIO_SID, TWILIO_TOKEN);
  } catch (err) {
    console.error('twilio init error', err);
    twilioClient = null;
  }
}

export const sendSms = async (phone, message) => {
  if (twilioClient && TWILIO_FROM) {
    try {
      const msg = await twilioClient.messages.create({ body: message, from: TWILIO_FROM, to: phone });
      return { success: true, providerResult: msg };
    } catch (err) {
      console.error('twilio send error', err);
      return { success: false, error: err };
    }
  }
  console.log(`[smsProvider] sendSms to=${phone} message=${message}`);
  return { success: true };
};

export default { sendSms };
