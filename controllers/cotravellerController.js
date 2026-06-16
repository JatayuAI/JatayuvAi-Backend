import * as cotravelService from "../services/cotravellerService.js";

const serviceResultResponse = (res, serviceRes, status = 200) => {
    return res.status(status).json(serviceRes);
};

export const createCotravellerDetails = async (req, res) => {
    try {
        const result = await cotravelService.addCoTravellerDetails(req);
        return serviceResultResponse(res, result, result.success ? 200 : 400);
    } catch (err) {
        console.error(err);
        return serviceResultResponse(res, { success: false, message: 'Internal Error' }, 500);
    }
};

export const updateCotravellerDetails = async (req, res) => {
    try {
        const result = await cotravelService.editCoTravellerDetails(req);
        return serviceResultResponse(res, result, result.success ? 200 : 400);
    } catch (err) {
        console.error(err);
        return serviceResultResponse(res, { success: false, message: 'Internal Error' }, 500);
    }
};

export const deleteCotravellerDetails = async (req, res) => {
    try {
        const result = await cotravelService.removeCoTravellerDetails(req);
        return serviceResultResponse(res, result, result.success ? 200 : 400);
    } catch (err) {
        console.error(err);
        return serviceResultResponse(res, { success: false, message: 'Internal Error' }, 500);
    }
};

export const getCotravellerDetails = async (req, res) => {
    try {
        const result = await cotravelService.listCoTravellersDetails(req);
        return serviceResultResponse(res, result, result.success ? 200 : 400);
    } catch (err) {
        console.error(err);
        return serviceResultResponse(res, { success: false, message: 'Internal Error' }, 500);
    }
};