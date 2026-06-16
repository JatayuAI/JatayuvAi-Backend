import * as authService from "../services/authService.js";
import * as googleAuthService from "../services/googleAuthService.js";
import * as userModel from "../models/userModel.js";
import * as tokenService from "../services/tokenService.js";

const serviceResultResponse = (res, serviceRes, status = 200) => {
  return res.status(status).json(serviceRes);
};

const serviceResult = (success, message, result = null) => ({
  success,
  message,
  result,
});

export const sendOtp = async (req, res) => {
  try {
    const { userIdentifier } = req.body || {};
    if (!userIdentifier)
      return serviceResultResponse(
        res,
        { success: false, message: "user_identifier_required" },
        400
      );
    const id = String(userIdentifier).trim();
    let phoneVal = null;
    let emailVal = null;
    if (id.includes("@")) emailVal = id.toLowerCase();
    else phoneVal = id;
    const ip = req.ip || req.connection?.remoteAddress || null;
    const userAgent = req.headers["user-agent"] || null;
    const result = await authService.sendOtp({
      phone: phoneVal,
      email: emailVal,
      ip,
      userAgent,
    });
    return serviceResultResponse(res, result, result.success ? 200 : 400);
  } catch (err) {
    console.error("sendOtp controller error", err);
    return serviceResultResponse(
      res,
      { success: false, message: "internal_error" },
      500
    );
  }
};

export const verifyOtp = async (req, res) => {
  try {
    const { userId, userIdentifier, otp } = req.body || {};
    if (!userIdentifier)
      return serviceResultResponse(
        res,
        { success: false, message: "user_identifier_required" },
        400
      );
    if (!otp)
      return serviceResultResponse(
        res,
        { success: false, message: "otp_required" },
        400
      );
    const id = String(userIdentifier).trim();
    const contactVal = id.includes("@") ? id.toLowerCase() : id;
    const ip = req.ip || req.connection?.remoteAddress || null;
    const userAgent = req.headers["user-agent"] || null;
    const result = await authService.verifyOtp({
      userId,
      contact: contactVal,
      otp,
      ip,
      userAgent,
    });
    return serviceResultResponse(res, result, result.success ? 200 : 400);
  } catch (err) {
    console.error("verifyOtp controller error", err);
    return serviceResultResponse(
      res,
      { success: false, message: "internal_error" },
      500
    );
  }
};

export const refresh = async (req, res) => {
  try {
    const { refreshToken } = req.body || {};
    if (!refreshToken)
      return serviceResultResponse(
        res,
        { success: false, message: "refresh_token_required" },
        400
      );
    const result = await authService.refreshAccessToken({ refreshToken });
    return serviceResultResponse(res, result, result.success ? 200 : 400);
  } catch (err) {
    console.error("refresh controller error", err);
    return serviceResultResponse(
      res,
      { success: false, message: "internal_error" },
      500
    );
  }
};

export const logout = async (req, res) => {
  try {
    const { refreshToken } = req.body || {};
    if (!refreshToken)
      return serviceResultResponse(
        res,
        { success: false, message: "refresh_token_required" },
        400
      );
    const result = await authService.revokeRefreshToken({ refreshToken });
    return serviceResultResponse(res, result, result.success ? 200 : 400);
  } catch (err) {
    console.error("logout controller error", err);
    return serviceResultResponse(
      res,
      { success: false, message: "internal_error" },
      500
    );
  }
};

export const googleLogin = async (req, res) => {
  try {
    const authUrl = googleAuthService.getGoogleAuthUrl();
    return res.json({ success: true, authUrl });
  } catch (err) {
    console.error("googleLogin controller error", err);
    return serviceResultResponse(
      res,
      { success: false, message: "internal_error" },
      500
    );
  }
};

export const googleCallback = async (req, res) => {
  try {
    const { code, error } = req.query;

    // Check if user denied permission
    if (error) {
      console.error("Google OAuth error:", error);
      return serviceResultResponse(
        res,
        { success: false, message: "google_auth_denied", error },
        400
      );
    }

    if (!code) {
      return serviceResultResponse(
        res,
        { success: false, message: "authorization_code_required" },
        400
      );
    }

    // Check if Google OAuth is configured
    if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
      console.error(
        "Google OAuth not configured - missing environment variables"
      );
      return serviceResultResponse(
        res,
        { success: false, message: "google_oauth_not_configured" },
        500
      );
    }

    // Get user profile from Google
    const googleProfile = await googleAuthService.getGoogleUserProfile(code);

    // Create or update user in database
    const user = await userModel.createOrUpdateUserFromGoogle(googleProfile);

    // Generate JWT tokens
    const payload = {
      sub: user.id,
      email: user.email,
      phone: user.phone,
      google_id: user.google_id,
    };
    const accessToken = tokenService.signAccessToken(payload);
    const refreshToken = await tokenService.createRefreshToken(user.id);

    return serviceResultResponse(
      res,
      {
        success: true,
        message: "google_authentication_successful",
        result: {
          token: accessToken,
          refreshToken,
          user: {
            id: user.id,
            email: user.email,
            first_name: user.first_name,
            last_name: user.last_name,
            profile_picture: user.profile_picture,
            is_email_verified: user.is_email_verified,
          },
        },
      },
      200
    );
  } catch (err) {
    console.error("googleCallback controller error:", err.message, err.stack);
    return serviceResultResponse(
      res,
      {
        success: false,
        message: "google_authentication_failed",
        error: process.env.NODE_ENV === "development" ? err.message : undefined,
      },
      500
    );
  }
};

export const googleTokenVerify = async (req, res) => {
  try {
    const { idToken } = req.body;

    console.log("Received request body:", req.body);
    console.log("idToken received:", idToken ? "Present" : "Missing");

    if (!idToken) {
      return serviceResultResponse(
        res,
        { success: false, message: "id_token_required" },
        400
      );
    }

    // Check if Google OAuth is configured
    if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
      console.error(
        "Google OAuth not configured - missing environment variables"
      );
      return serviceResultResponse(
        res,
        { success: false, message: "google_oauth_not_configured" },
        500
      );
    }

    // Verify Google ID token (for frontend Google Sign-In)
    const googleProfile = await googleAuthService.verifyGoogleIdToken(idToken);
    // Create or update user in database
    const user = await userModel.createOrUpdateUserFromGoogle(googleProfile);
    const payload = { sub: user.id, phone: user.phone, email: user.email };
    // issue access token and refresh token
    const accessToken = tokenService.signAccessToken(payload);
    const refreshToken = await tokenService.createRefreshToken(user.id);

    var result = serviceResult(true, "Successfully logged In through Google", {
      token: accessToken,
      refreshToken,
      user,
    });
    return serviceResultResponse(res, result, result.success ? 200 : 400);
  } catch (err) {
    console.error(
      "googleTokenVerify controller error:",
      err.message,
      err.stack
    );
    return serviceResultResponse(
      res,
      {
        success: false,
        message: "invalid_google_token",
        error: process.env.NODE_ENV === "development" ? err.message : undefined,
      },
      500
    );
  }
};

export const googleMobileVerify = async (req, res) => {
  try {
    const { idToken } = req.body || {};
    if (!idToken) {
      return serviceResultResponse(
        res,
        { success: false, message: "id_token_required" },
        400
      );
    }

    // Allow mobile-specific client IDs
    const mobileClientIdsEnv = process.env.GOOGLE_MOBILE_CLIENT_IDS || process.env.GOOGLE_CLIENT_IDS;
    if (!mobileClientIdsEnv) {
      console.error('Mobile Google client IDs not configured (GOOGLE_MOBILE_CLIENT_IDS or GOOGLE_CLIENT_IDS)');
      return serviceResultResponse(res, { success: false, message: 'google_oauth_not_configured' }, 500);
    }

    const clientIds = mobileClientIdsEnv.split(',').map(s => s.trim()).filter(Boolean);
    const googleProfile = await googleAuthService.verifyGoogleIdToken(idToken, clientIds);

    // Create or update user in database
    const user = await userModel.createOrUpdateUserFromGoogle(googleProfile);
    const payload = { sub: user.id, phone: user.phone, email: user.email };
    const accessToken = tokenService.signAccessToken(payload);
    const refreshToken = await tokenService.createRefreshToken(user.id);

    const result = serviceResult(true, 'Successfully logged In through Google (mobile)', { token: accessToken, refreshToken, user });
    return serviceResultResponse(res, result, 200);
  } catch (err) {
    console.error('googleMobileVerify controller error:', err.message, err.stack);
    return serviceResultResponse(
      res,
      {
        success: false,
        message: 'invalid_google_token',
        error: process.env.NODE_ENV === 'development' ? err.message : undefined,
      },
      500
    );
  }
};

export default {
  sendOtp,
  verifyOtp,
  refresh,
  logout,
  googleLogin,
  googleCallback,
  googleTokenVerify,
};
