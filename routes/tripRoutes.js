import express from "express";
import {
    planTripAuto,
    saveTrip,
    getUserTrips,
    getTripById,
    deleteTrip,
    getUpcomingTrips
} from "../controllers/tripController.js";
import { verifyAuth } from "../middlewares/auth.js";

const tripRouter = express.Router();

tripRouter.post("/planTripAuto", verifyAuth, planTripAuto);
// tripRouter.post("/planTripWithTransport", verifyAuth, planTripWithTransport);
// tripRouter.post("/getTransportOptions", verifyAuth, getTransportOptions);
// tripRouter.post("/getNearestHub", verifyAuth, getNearestHub);

tripRouter.post("/saveTrip", verifyAuth, saveTrip);

// Get upcoming trips
tripRouter.get("/upcoming", verifyAuth, getUpcomingTrips);

// Get all trips for user
tripRouter.get("/getAllTrips", verifyAuth, getUserTrips);

// Get specific trip
tripRouter.get("/:tripId", verifyAuth, getTripById);

// // Update trip status
// tripRouter.patch("/:tripId/status", verifyAuth, updateTripStatus);

// Delete trip
tripRouter.delete("/:tripId", verifyAuth, deleteTrip);


export default tripRouter;
