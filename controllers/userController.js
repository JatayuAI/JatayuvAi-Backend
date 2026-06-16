import * as userService from "../services/userService.js";

const serviceResultResponse = (res, serviceRes, status = 200) => {
    return res.status(status).json(serviceRes);
};

// Validation Regex Patterns
const AADHAAR_REGEX = /^\d{12}$/;
const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/i;
const PASSPORT_REGEX = /^[A-Z][0-9]{7}$/i;

export const verifyUser = async (req, res) => {
    try {
        const userId = req.userId;
        const result = await userService.getUserData(userId);
        return serviceResultResponse(res, result, result.success ? 200 : 404);
    } catch (err) {
        return serviceResultResponse(res, { success: false, message: 'Internal Error' }, 500);
    }
};

export const update_details = async (req, res) => {
    try {
        const { user_documents } = req.body;
        // Perform validations if user_documents are provided
        if (user_documents) {
            const { aadhar_number, pan_card_number, passport_number } = user_documents;
            if (aadhar_number && !AADHAAR_REGEX.test(aadhar_number)) {
                return res.status(400).json({ 
                    success: false, 
                    message: 'Invalid Aadhaar Card number. Must be exactly 12 digits.' 
                });
            }

            if (pan_card_number && !PAN_REGEX.test(pan_card_number)) {
                return res.status(400).json({ 
                    success: false, 
                    message: 'Invalid PAN Card number. Format: 5 letters, 4 digits, 1 letter.' 
                });
            }

            if (passport_number && !PASSPORT_REGEX.test(passport_number)) {
                return res.status(400).json({ 
                    success: false, 
                    message: 'Invalid Passport number. Format: 1 letter followed by 7 digits.' 
                });
            }
        }

        const result = await userService.updateUserDetails(req);
        return serviceResultResponse(res, result, result.success ? 200 : 400);
    } catch (err) {
        console.error(err);
        return serviceResultResponse(res, { success: false, message: 'Internal Error' }, 500);
    }
};

export const getUserDetails = async (req, res) => {
  try {
    const result = await userService.getUserDetails(req);
    return serviceResultResponse(res, result, result.success ? 200 : 404);
  } catch (err) {
    console.error(err);
    return serviceResultResponse(res, { success: false, message: 'Internal Error' }, 500);
  }
};

export const handleSubscribe = async (req, res) => {
    try {
        const email = req.body.email;
        const result = await userService.mailToUser({ email });
        return serviceResultResponse(res, result, result.success ? 200 : 400);
    } catch (err) {
        console.error(err);
        return serviceResultResponse(res, { success: false, message: 'Internal Error' }, 500);
    }
};
