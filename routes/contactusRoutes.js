import express from "express"
import { handleContactForm  } from "../controllers/contactusController.js"

const contactusRouter = express.Router();
contactusRouter.use(express.json());

contactusRouter.post('/SendMessage', handleContactForm );

export default contactusRouter;