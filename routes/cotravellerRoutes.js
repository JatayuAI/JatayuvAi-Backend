import express from "express"
import { createCotravellerDetails, updateCotravellerDetails, deleteCotravellerDetails, getCotravellerDetails} from "../controllers/cotravellerController.js";
import { verifyAuth } from "../middlewares/auth.js";

const cotravellerRouter = express.Router();

cotravellerRouter.post('/createCotravellerDetails', verifyAuth, createCotravellerDetails);
cotravellerRouter.post('/updateCotravellerDetails', verifyAuth, updateCotravellerDetails);
cotravellerRouter.delete('/deleteCotravellerDetails', verifyAuth, deleteCotravellerDetails);
cotravellerRouter.get('/getAllCotravellerDetails', verifyAuth, getCotravellerDetails);

export default cotravellerRouter;