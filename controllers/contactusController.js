import { sendMailMsg } from "../services/contactusService.js";

const serviceResultResponse = (res, serviceRes, status = 200) => {
    return res.status(status).json(serviceRes);
};

export const handleContactForm = async (req, res) => {
    try {
        const details = req.body;
        const name = details.name;
        const email = details.email;
        const message = details.message;

        const result = await sendMailMsg({ name, email, message });
        return serviceResultResponse(res, result, result.success ? 200 : 400);
    } catch (err) {
        console.error(err);
        return serviceResultResponse(res, { success: false, message: 'Internal Error' }, 500);
    }
};

export default handleContactForm;