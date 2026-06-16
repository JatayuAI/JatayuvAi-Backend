import mongoose from "mongoose";

const { Schema } = mongoose;

/* ============================================================
   PLACE (Google Places aligned)
   ============================================================ */
const PlaceSchema = new Schema({
  id: String, // Google place_id
  name: String,

  rating: Number,
  userRatingsTotal: Number,

  address: String,
  vicinity: String,
  mapLink: String,

  category: String,
  categoryKey: String,
  rawTypes: [String],
  types: [String],

  priceLevel: Number,

  opening_hours: Schema.Types.Mixed,

  location: {
    lat: Number,
    lon: Number
  },

  thumbnail: String,
  photosAvailable: Boolean,
  photoCount: Number,
  source: String
}, { _id: false });

/* ============================================================
   TRANSPORT (bus/train/flight/car)
   ============================================================ */
const TransportSchema = new Schema({
  mode: {
    type: String,
    enum: ["flight", "train", "bus", "car"],
    required: true
  },

  departureTime: String,
  arrivalTime: String,
  duration: String,

  // Cost & scoring
  fare: Number,
  cost: Number,
  score: Number,

  // Provider info
  provider: String,
  busName: String,
  trainName: String,
  flightName: String,
  serviceNumber: String,

  availability: String,

  viaHub: { type: Boolean, default: false },
  hub: Schema.Types.Mixed,
  hubs: {
    from: Schema.Types.Mixed,
    to: Schema.Types.Mixed
  },

  segments: [Schema.Types.Mixed],
  reasoning: String,
  additionalInfo: Schema.Types.Mixed
}, { _id: false });

/* ============================================================
   HUB PLAN
   ============================================================ */
const HubPlanSchema = new Schema({
  hubName: String,
  overnightRequired: { type: Boolean, default: false },
  note: String,

  stay: [PlaceSchema],
  food: [PlaceSchema],

  reasoning: [String],

  transfer: {
    mapsLink: String,
    // Google Distance Matrix returns an object { distance, duration }
    // Accept mixed to store both strings instead of forcing numeric cast.
    estimatedDistanceKm: Schema.Types.Mixed
  }
}, { _id: false });

/* ============================================================
   DESTINATION PLAN
   ============================================================ */
const DestinationPlanSchema = new Schema({
  attractions: [PlaceSchema],
  hotels: [PlaceSchema],
  food: [PlaceSchema],
  reasoning: [String]
}, { _id: false });

/* ============================================================
   RETURN PLAN
   ============================================================ */
const ReturnPlanSchema = new Schema({
  found: { type: Boolean, default: false },
  selectedTransport: TransportSchema,
  reasoning: String,
  reason: String
}, { _id: false });

/* ============================================================
   MAIN TRIP SCHEMA
   ============================================================ */
const TripSchema = new Schema({
  // Supabase auth.users.id (UUID)
  supabaseUserId: {
    type: String,
    required: true,
    index: true
  },

  tripType: {
    type: String,
    enum: ["one-way", "round-trip"],
    default: "one-way"
  },

  /* ---------- USER PREFERENCES ---------- */
  preferences: {
    fromLocation: { type: String, required: true },
    toLocation: { type: String, required: true },
    startDate: String,
    returnDate: String,
    endDate: String,
    budget: Number,
    interests: [String],
    preferredStartTime: String,
    preferredReturnTime: String,
    transportMode: String,
    additionalPrefs: Schema.Types.Mixed
  },

  /* ---------- ONWARD ---------- */
  onward: {
    selectedTransport: TransportSchema,
    reasoning: String,
    hubPlan: HubPlanSchema
  },

  /* ---------- DESTINATION ---------- */
  destinationPlan: DestinationPlanSchema,

  /* ---------- RETURN ---------- */
  return: ReturnPlanSchema,

  /* ---------- SUMMARY ---------- */
  tripSummary: String,

  /* ---------- STATUS ---------- */
  status: {
    type: String,
    enum: ["planned", "booked", "in-progress", "completed", "cancelled"],
    default: "planned"
  },

  /* ---------- FUTURE BOOKINGS ---------- */
  bookings: {
    transport: [Schema.Types.Mixed],
    accommodation: [Schema.Types.Mixed],
    activities: [Schema.Types.Mixed]
  }
}, {
  timestamps: true
});

/* ============================================================
   INDEXES
   ============================================================ */
TripSchema.index({ supabaseUserId: 1, createdAt: -1 });
TripSchema.index({ "preferences.fromLocation": 1, "preferences.toLocation": 1 });
TripSchema.index({ status: 1 });

/* ============================================================
   METHODS
   ============================================================ */
TripSchema.methods.updateStatus = function (newStatus) {
  this.status = newStatus;
  return this.save();
};

TripSchema.statics.findByUserId = function (supabaseUserId, options = {}) {
  const { limit = 10, skip = 0, status } = options;
  const query = { supabaseUserId };
  if (status) query.status = status;

  return this.find(query)
    .sort({ createdAt: -1 })
    .limit(limit)
    .skip(skip);
};

TripSchema.statics.findUpcomingTrips = function (supabaseUserId) {
  const today = new Date().toISOString().split("T")[0];
  return this.find({
    supabaseUserId,
    "preferences.startDate": { $gte: today },
    status: { $in: ["planned", "booked"] }
  }).sort({ "preferences.startDate": 1 });
};

/* ============================================================
   EXPORT
   ============================================================ */
const Trip = mongoose.model("Trip", TripSchema);
export default Trip;
