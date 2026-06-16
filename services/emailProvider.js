import nodemailer from 'nodemailer';

const smtpUrl = process.env.SMTP_URL || null;
let transporter = null;
if (smtpUrl) {
  try {
    transporter = nodemailer.createTransport(smtpUrl);
  } catch (err) {
    console.error('nodemailer init error', err);
    transporter = null;
  }
}

export const sendEmail = async (to, subject, text, html = null) => {
  if (transporter) {
    try {
      const info = await transporter.sendMail({ from: process.env.EMAIL_FROM || 'noreply@example.com', to, subject, text, html });
      return { success: true, info };
    } catch (err) {
      console.error('sendEmail error', err);
      return { success: false, error: err };
    }
  }
  console.log(`[emailProvider] sendEmail to=${to} subject=${subject} text=${text}`);
  return { success: true };
};

export default { sendEmail };
