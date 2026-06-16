import express from 'express';
import { sendOtp, verifyOtp, refresh, logout, googleLogin, googleCallback, googleTokenVerify, googleMobileVerify } from '../controllers/authController.js';

const authRouter = express.Router();

authRouter.post('/send-otp', sendOtp);
authRouter.post('/verify-otp', verifyOtp);
authRouter.post('/refresh', refresh);
authRouter.post('/logout', logout);

// Google OAuth routes
authRouter.get('/google', googleLogin);
authRouter.get('/google/callback', googleCallback);
authRouter.get('/Callback', googleCallback); // For Google Console redirect URI
authRouter.post('/google/verify', googleTokenVerify);
authRouter.post('/google/mobile', googleMobileVerify);

export default authRouter;
