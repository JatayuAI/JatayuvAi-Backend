import { google } from 'googleapis';
import axios from 'axios';

const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;
const GOOGLE_REDIRECT_URI = process.env.GOOGLE_REDIRECT_URI;

// Configure OAuth2 client
const oauth2Client = new google.auth.OAuth2(
    GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET,
    GOOGLE_REDIRECT_URI
);

/**
 * Generate Google OAuth2 authorization URL
 * @returns {string} Authorization URL
 */
export const getGoogleAuthUrl = () => {
    const scopes = [
        'https://www.googleapis.com/auth/userinfo.profile',
        'https://www.googleapis.com/auth/userinfo.email',
    ];

    return oauth2Client.generateAuthUrl({
        access_type: 'offline',
        scope: scopes,
        prompt: 'consent',
    });
};

/**
 * Exchange authorization code for tokens and get user profile
 * @param {string} code - Authorization code from callback
 * @returns {Promise<Object>} User profile data
 */
export const getGoogleUserProfile = async (code) => {
    try {
        // Exchange code for tokens
        const { tokens } = await oauth2Client.getToken(code);
        oauth2Client.setCredentials(tokens);

        // Get user profile information
        const response = await axios.get(
            'https://www.googleapis.com/oauth2/v2/userinfo',
            {
                headers: {
                    Authorization: `Bearer ${tokens.access_token}`,
                },
            }
        );

        return {
            googleId: response.data.id,
            email: response.data.email,
            name: response.data.name,
            givenName: response.data.given_name,
            familyName: response.data.family_name,
            picture: response.data.picture,
            verified: response.data.verified_email,
        };
    } catch (error) {
        console.error('Error getting Google user profile:', error);
        throw new Error('Failed to authenticate with Google');
    }
};

/**
 * Verify Google ID token (alternative method for frontend authentication)
 * @param {string} idToken - Google ID token
 * @returns {Promise<Object>} Decoded token payload
 */
export const verifyGoogleIdToken = async (idToken, audience) => {
    try {
        // allow passing a single audience string or an array of allowed client IDs
        const aud = audience || GOOGLE_CLIENT_ID;
        const ticket = await oauth2Client.verifyIdToken({
            idToken,
            audience: aud,
        });
        const payload = ticket.getPayload();

        return {
            googleId: payload.sub,
            email: payload.email,
            name: payload.name,
            givenName: payload.given_name,
            familyName: payload.family_name,
            picture: payload.picture,
            verified: payload.email_verified,
            payload,
        };
    } catch (error) {
        console.error('Error verifying Google ID token:', error);
        throw new Error('Invalid Google ID token');
    }
};

export default {
    getGoogleAuthUrl,
    getGoogleUserProfile,
    verifyGoogleIdToken,
};
