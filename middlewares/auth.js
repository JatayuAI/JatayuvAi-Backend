import * as authService from '../services/authService.js';

export const verifyAuth = (req, res, next) => {
    // // Skip auth check for OPTIONS preflight requests
    // if (req.method === 'OPTIONS') {
    //     return next();
    // }
    
    const authHeader = req.headers['authorization'] || req.headers['Authorization'];
    if (!authHeader) {
        return res.status(401).json({ success: false, message: 'authorization_header_missing' });
    }
    const parts = authHeader.split(' ');
    if (parts.length !== 2 || parts[0].toLowerCase() !== 'bearer') {
        return res.status(401).json({ success: false, message: 'invalid_authorization_format' });
    }
    const token = parts[1];
    const verification = authService.verifyToken(token);
    if (!verification.success) {
        return res.status(401).json({ success: false, message: 'invalid_or_expired_token' });
    }
    // attach user id to request
    req.userId = verification.result.payload.sub;
    next();
};