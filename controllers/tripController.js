import { v4 as uuidv4, validate as uuidValidate } from "uuid";
import { createClient } from "redis";

import { findBestTransport } from "../services/transportService.js";
import {
  planHubActivities,
  planDestinationActivities,
  generateTripSummary
} from "../services/tripPlannerService.js";
import { getLatLon } from "../utils/geocodeUtils.js";
import Trip from "../models/Trip.js";

/* ============================================================
   REDIS SETUP
   ============================================================ */
let redisClient = null;
const redisUrl = process.env.REDIS_URL || null;

if (redisUrl) {
  try {
    redisClient = createClient({ url: redisUrl });
    redisClient.connect().catch(err => {
      console.error("Redis connect error", err);
      redisClient = null;
    });
  } catch (err) {
    console.error("Redis init error", err);
    redisClient = null;
  }
}

/* ============================================================
   1️⃣ PLAN TRIP (PREVIEW ONLY — REDIS STORED)
   ============================================================ */
export async function planTripAuto(req, res, next) {
  try {
    const prefs = req.body || {};

    if (!prefs.fromLocation || !prefs.toLocation) {
      return res.status(400).json({
        message: "fromLocation and toLocation are required"
      });
    }

    /* ---------- ONWARD TRANSPORT ---------- */
    const onward = await findBestTransport(
      prefs.fromLocation,
      prefs.toLocation,
      prefs
    );

    if (!onward?.best) {
      return res.status(404).json({
        message: "No transport found",
        options: onward
      });
    }

    /* ---------- HUB PLAN ---------- */
    let hubPlan = null;

    if (onward.best.viaHub) {
      let hubCandidate =
        onward.best.hubs?.to ||
        onward.best.hub ||
        onward.best.hubs?.from;

      if (hubCandidate && !(hubCandidate.lat && hubCandidate.lon)) {
        const hubName =
          typeof hubCandidate === "string"
            ? hubCandidate
            : hubCandidate?.name;

        if (hubName) {
          const geo = await getLatLon(hubName);
          if (geo) {
            hubCandidate = {
              ...(typeof hubCandidate === "object" ? hubCandidate : {}),
              lat: geo.lat,
              lon: geo.lon,
              name: hubName
            };
          }
        }
      }

      hubPlan = await planHubActivities(
        hubCandidate,
        onward.best.arrivalTime,
        prefs
      );
    }

    /* ---------- DESTINATION PLAN ---------- */
    const destinationPlan = await planDestinationActivities(
      prefs.toLocation,
      prefs
    );

    /* ---------- RETURN PLAN (OPTIONAL) ---------- */
    let returnPlan = null;
    const returnDate = prefs.returnDate || prefs.endDate;

    if (returnDate) {
      const returnPrefs = {
        ...prefs,
        startDate: returnDate,
        returnDate,
        preferredStartTime: prefs.preferredReturnTime || "evening",
        isReturn: true
      };

      const back = await findBestTransport(
        prefs.toLocation,
        prefs.fromLocation,
        returnPrefs
      );

      returnPlan = back?.best
        ? {
          found: true,
          selectedTransport: back.best,
          reasoning: back.reasoning
        }
        : {
          found: false,
          reason: "No return transport found"
        };
    }

    /* ---------- SUMMARY ---------- */
    const tripSummary = generateTripSummary({
      best: onward.best,
      prefs: { ...prefs, returnDate },
      hubPlan,
      destinationPlan
    });

    /* ---------- PREVIEW PAYLOAD ---------- */
    const previewPayload = {
      preview: true,
      tripType: returnDate ? "round-trip" : "one-way",
      preferences: {
        fromLocation: prefs.fromLocation,
        toLocation: prefs.toLocation,
        startDate: prefs.startDate,
        returnDate: prefs.returnDate,
        endDate: prefs.endDate,
        budget: prefs.budget,
        interests: prefs.interests,
        preferredStartTime: prefs.preferredStartTime,
        preferredReturnTime: prefs.preferredReturnTime,
        transportMode: prefs.transportMode
      },
      onward: {
        selectedTransport: onward.best,
        reasoning: onward.reasoning,
        hubPlan
      },
      destinationPlan,
      return: returnPlan,
      tripSummary
    };

    /* ---------- STORE IN REDIS ---------- */
    let planId = null;

    if (redisClient) {
      planId = uuidv4();
      const redisKey = `trip:plan:${planId}`;

      await redisClient.setEx(
        redisKey,
        60 * 20, // ⏱ 20 minutes TTL
        JSON.stringify(previewPayload)
      );
    }

    /* ---------- RESPONSE ---------- */
    res.json({
      planId,
      preview: true,
      data: previewPayload
    });
  } catch (e) {
    next(e);
  }
}

/* ============================================================
   2️⃣ SAVE TRIP (USING planId)
   ============================================================ */
export async function saveTrip(req, res, next) {
  try {
    const supabaseUserId = req.userId;

    if (!supabaseUserId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    const { planId } = req.body;

    let tripPayload = null;
    let usedFallbackPayload = false;
    let redisKey = null;

    // Primary path: use cached preview if redis and planId are available
    if (planId && uuidValidate(planId) && redisClient) {
      try {
        redisKey = `trip:plan:${planId}`;
        const cached = await redisClient.get(redisKey);
        if (cached) {
          tripPayload = JSON.parse(cached);
        }
      } catch (err) {
        console.warn("Redis lookup failed for saveTrip", err?.message || err);
      }
    }

    // Fallback path: accept full payload in request body (useful when Redis is unavailable in envs like Vercel)
    if (!tripPayload) {
      const { tripType, preferences, onward, destinationPlan, return: returnPlan, tripSummary } = req.body;

      const missingFields = [];
      if (!preferences?.fromLocation) missingFields.push("preferences.fromLocation");
      if (!preferences?.toLocation) missingFields.push("preferences.toLocation");
      if (!onward?.selectedTransport) missingFields.push("onward.selectedTransport");

      if (missingFields.length) {
        return res.status(400).json({
          message: "Trip data is incomplete; send a planId or full trip payload",
          missingFields
        });
      }

      tripPayload = {
        preview: false,
        tripType: tripType || (returnPlan ? "round-trip" : "one-way"),
        preferences,
        onward,
        destinationPlan,
        return: returnPlan,
        tripSummary
      };

      usedFallbackPayload = true;
    }

    const tripData = {
      supabaseUserId,
      preview: false,
      status: "planned",
      ...tripPayload
    };

    const savedTrip = await Trip.create(tripData);

    // cleanup preview cache if used
    if (redisKey && redisClient) {
      redisClient.del(redisKey).catch(() => { });
    }

    res.status(201).json({
      success: true,
      message: "Trip saved successfully",
      tripId: savedTrip._id,
      source: usedFallbackPayload ? "payload" : "redis"
    });
  } catch (e) {
    next(e);
  }
}

/* ============================================================
   3️⃣ GET USER TRIPS
   ============================================================ */
export async function getUserTrips(req, res, next) {
  try {
    const { limit = 10, skip = 0, status } = req.query;

    const trips = await Trip.findByUserId(req.userId, {
      limit: Number(limit),
      skip: Number(skip),
      status
    });

    const total = await Trip.countDocuments({
      supabaseUserId: req.userId
    });

    res.json({
      trips,
      pagination: {
        total,
        limit: Number(limit),
        skip: Number(skip),
        hasMore: total > Number(skip) + trips.length
      }
    });
  } catch (e) {
    next(e);
  }
}

/* ============================================================
   4️⃣ GET TRIP BY ID
   ============================================================ */
export async function getTripById(req, res, next) {
  try {
    const trip = await Trip.findOne({
      _id: req.params.tripId,
      supabaseUserId: req.userId
    });

    if (!trip) {
      return res.status(404).json({ message: "Trip not found" });
    }

    res.json(trip);
  } catch (e) {
    next(e);
  }
}

/* ============================================================
   5️⃣ DELETE TRIP
   ============================================================ */
export async function deleteTrip(req, res, next) {
  try {
    const trip = await Trip.findOneAndDelete({
      _id: req.params.tripId,
      supabaseUserId: req.userId
    });

    if (!trip) {
      return res.status(404).json({ message: "Trip not found" });
    }

    res.json({
      success: true,
      message: "Trip deleted",
      tripId: trip._id
    });
  } catch (e) {
    next(e);
  }
}

/* ============================================================
   6️⃣ GET UPCOMING TRIPS
   ============================================================ */
export async function getUpcomingTrips(req, res, next) {
  try {
    const trips = await Trip.findUpcomingTrips(req.userId);
    res.json({ trips, count: trips.length });
  } catch (e) {
    next(e);
  }
}
