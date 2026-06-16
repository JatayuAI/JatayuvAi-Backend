import express from "express"
import { update_details, getUserDetails, handleSubscribe} from "../controllers/userController.js";
import { verifyAuth } from "../middlewares/auth.js";

const userRouter = express.Router();

userRouter.post('/updateUserDetails', verifyAuth, update_details);
userRouter.get('/getUserDetails', verifyAuth, getUserDetails);
userRouter.post('/subscribe', handleSubscribe);

export default userRouter;