// Simple in-memory user store for demo purposes
// In production replace with a real database

import supabase from "../services/supabaseClient.js";
import * as attemptStore from "../services/attemptStore.js";
import { v4 as uuidv4, validate as uuidValidate } from "uuid";

const users = new Map();
// Contact-level attempts for when user record doesn't exist yet
// contact-level attempts are now backed by services/attemptStore (Redis preferred)

/**
 * Create or return existing user by phone
 * @param {string} phone
 * @returns {object} user
 */
export const createOrGetUserByPhone = async (phone) => {
  if (supabase) {
    // try to find in public.users
    const { data } = await supabase
      .from("users")
      .select("*")
      .eq("phone", phone)
      .limit(1)
      .maybeSingle();
    if (data) return data;
    // create
    const { data: inserted } = await supabase
      .from("users")
      .insert({ phone, is_phone_verified: true })
      .select()
      .single();
    return inserted;
  }
  for (const user of users.values()) {
    if (user.phone === phone) return user;
  }
  const id = String(users.size + 1);
  const user = {
    id,
    phone,
    createdAt: Date.now(),
    sendAttempts: [],
    verifyAttempts: { count: 0, lockedUntil: null },
  };
  users.set(id, user);
  return user;
};

export const getUserById = async (id) => {
  if (supabase) {
    const { data } = await supabase
      .from("users")
      .select("*")
      .eq("id", id)
      .limit(1)
      .maybeSingle();
    return data || null;
  }
  return users.get(id) || null;
};

export const getUserByPhone = async (phone) => {
  if (supabase) {
    const { data } = await supabase
      .from("users")
      .select("*")
      .eq("phone", phone)
      .limit(1)
      .maybeSingle();
    return data || null;
  }
  for (const user of users.values()) {
    if (user.phone === phone) return user;
  }
  return null;
};

const contactKey = (type, val) => `${type}:${val}`;

export const recordSendAttemptForContact = async (type, val) => {
  return await attemptStore.recordSendAttempt(type, val);
};

export const canSendOtpForContact = async (type, val, maxPerDay = 10) => {
  const count = await attemptStore.getSendCount(type, val);
  return count < maxPerDay;
};

export const createOrGetUserByEmail = async (email) => {
  if (supabase) {
    const { data } = await supabase
      .from("users")
      .select("*")
      .eq("email", email)
      .limit(1)
      .maybeSingle();
    if (data) return data;
    const { data: inserted } = await supabase
      .from("users")
      .insert({ email, is_email_verified: true })
      .select()
      .single();
    return inserted;
  }
  for (const user of users.values()) {
    if (user.email === email) return user;
  }
  const id = String(users.size + 1);
  const user = {
    id,
    email,
    createdAt: Date.now(),
    sendAttempts: [],
    verifyAttempts: { count: 0, lockedUntil: null },
  };
  users.set(id, user);
  return user;
};

export const getUserByEmail = async (email) => {
  if (supabase) {
    const { data } = await supabase
      .from("users")
      .select("*")
      .eq("email", email)
      .limit(1)
      .maybeSingle();
    return data || null;
  }
  for (const user of users.values()) {
    if (user.email === email) return user;
  }
  return null;
};

export const createOrUpdateUserFromGoogle = async (googleProfile) => {
  // Extract email from Google profile
  const email = googleProfile.email;
  if (!email) {
    throw new Error("Email not provided by Google");
  }

  if (supabase) {
    // Check if user exists
    const { data: existingUser } = await supabase
      .from("users")
      .select("*")
      .eq("email", email)
      .limit(1)
      .maybeSingle();

    if (!existingUser) {
   const { data: newUser, error } = await supabase
  .from("users")
  .insert({
    email: email,
    is_email_verified: true,
    first_name:
      googleProfile.givenName || googleProfile.name?.split(" ")[0],
    last_name:
      googleProfile.familyName ||
      googleProfile.name?.split(" ").slice(1).join(" ")
  })
  .select()
  .single();

console.log("Insert error:", error);
console.log("New user:", newUser);

      return newUser;
    } else {
      return existingUser;
    }
  }
};

export const recordVerifyAttemptForContact = async (
  type,
  val,
  maxAttempts = 5,
  lockMinutes = 15
) => {
  return await attemptStore.recordVerifyAttempt(
    type,
    val,
    maxAttempts,
    lockMinutes
  );
};

export const resetVerifyAttemptsForContact = async (type, val) => {
  return await attemptStore.resetVerifyAttempts(type, val);
};

/**
 * Save OTP and expiry for a user
 */
export const saveOtpForUser = (userId, otp, ttlSeconds = 300) => {
  const user = users.get(userId);
  if (!user) return false;
  user.otp = String(otp);
  user.otpExpiresAt = Date.now() + ttlSeconds * 1000;
  users.set(userId, user);
  return true;
};

export const verifyOtpForUser = (userId, otp) => {
  const user = users.get(userId);
  if (!user) return { ok: false, reason: "user_not_found" };
  // check if verify locked
  if (
    user.verifyAttempts &&
    user.verifyAttempts.lockedUntil &&
    Date.now() < user.verifyAttempts.lockedUntil
  ) {
    return { ok: false, reason: "verify_locked" };
  }
  if (!user.otp || !user.otpExpiresAt) return { ok: false, reason: "no_otp" };
  if (Date.now() > user.otpExpiresAt)
    return { ok: false, reason: "otp_expired" };
  if (String(otp) !== String(user.otp))
    return { ok: false, reason: "invalid_otp" };
  // OTP verified — remove OTP fields
  delete user.otp;
  delete user.otpExpiresAt;
  // reset verify attempts on success
  if (user.verifyAttempts) {
    user.verifyAttempts.count = 0;
    user.verifyAttempts.lockedUntil = null;
  }
  users.set(userId, user);
  return { ok: true, user };
};

// Send attempt helpers
export const recordSendAttempt = async (userId) => {
  // use attemptStore with type 'user' to persist per-user send attempts
  const cnt = await attemptStore.recordSendAttempt("user", String(userId));
  return cnt;
};

export const canSendOtp = async (userId, maxPerDay = 10) => {
  const count = await attemptStore.getSendCount("user", String(userId));
  return count < maxPerDay;
};

// Verify attempt helpers
export const recordVerifyAttempt = async (
  userId,
  maxAttempts = 5,
  lockMinutes = 15
) => {
  return await attemptStore.recordVerifyAttempt(
    "user",
    String(userId),
    maxAttempts,
    lockMinutes
  );
};

export const resetVerifyAttempts = async (userId) => {
  return await attemptStore.resetVerifyAttempts("user", String(userId));
};

// ✅ Get user by email or phone
export const getUserByEmailOrPhone = async (email, phone) => {
  const { data, error } = await supabase
    .from("users")
    .select("*")
    .or(`email.eq.${email},phone.eq.${phone}`)
    .maybeSingle();
  if (error) throw error;
  return data;
};

// ✅ Insert new user
export const insertUser = async (user) => {
  const { data, error } = await supabase
    .from("users")
    .insert({
      email: user.email,
      phone: user.phone,
      first_name: user.first_name,
      last_name: user.last_name,
      is_profile_complete: user.is_profile_complete,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .select()
    .single();
  if (error) throw error;
  return data;
};

// ✅ Get user by email + id
export const getUserByEmailAndId = async (email, id) => {
  const { data, error } = await supabase
    .from("users")
    .select("*")
    .eq("email", email)
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data;
};

const sanitizePayload = (payload, table) => {
  const cleaned = {};

  for (const [key, value] of Object.entries(payload)) {
    // Skip null, undefined, empty string, or literal "string"
    if (value == null || value === "" || value === "string") continue;

    cleaned[key] = value;
  }

  // ----------- ONLY FOR INSERT (no existing row) -----------
  // If caller passes an `id`, validate it; otherwise generate one
  if (cleaned.id) {
    if (table === "user_documents" && !uuidValidate(cleaned.id)) {
      throw new Error("Invalid UUID for user_documents.id");
    }
    if (table === "user_info" && !Number.isInteger(Number(cleaned.id))) {
      throw new Error("Invalid integer for user_info.id");
    }
  } else {
    // Generate appropriate id for new rows
    if (table === "user_documents") {
      cleaned.id = uuidv4();
    }
    // user_info.id is serial (int8) → let DB auto-generate, do NOT send
  }

  return cleaned;
};

// userModel.js — add this function

export const checkProfileCompletion = async (user_id) => {
  try {
    const REQUIRED_INFO_FIELDS = [
      "gender",
      "date_of_birth",
      "nationality",
      "martial_status",
      "city_of_residency",
      "state",
      "currency",
      "language",
    ];

    const REQUIRED_DOCS_FIELDS = [
      "passport_number",
      "expiry_date",
      "adhaar_number",
      "pan_card_number",
      "issuing_country",
    ];

    // Fetch both tables in parallel
    const [infoRes, docsRes] = await Promise.all([
      supabase
        .from("user_info")
        .select(REQUIRED_INFO_FIELDS.join(","))
        .eq("user_id", user_id)
        .maybeSingle(),
      supabase
        .from("user_documents")
        .select(REQUIRED_DOCS_FIELDS.join(","))
        .eq("user_id", user_id)
        .maybeSingle(),
    ]);

    const info = infoRes.data;
    const docs = docsRes.data;

    const isInfoComplete =
      info &&
      REQUIRED_INFO_FIELDS.every(
        (field) => info[field] && info[field] !== "" && info[field] !== "string"
      );

    const isDocsComplete =
      docs &&
      REQUIRED_DOCS_FIELDS.every(
        (field) => docs[field] && docs[field] !== "" && docs[field] !== "string"
      );

    return isInfoComplete && isDocsComplete;
  } catch (err) {
    console.error("checkProfileCompletion error:", err);
    return false;
  }
};

/**
 * ✅ UPSERT user_info
 */
export const upsertUserInfo = async (user_id, user_info) => {
  try {
    const { firstName, lastName, phone, email, ...rest } = user_info;

    // --- Normalize date_of_birth ---
    if (rest.date_of_birth && rest.date_of_birth !== "string") {
      const parsedDate = new Date(rest.date_of_birth);
      if (!isNaN(parsedDate)) {
        // Keep only the date (YYYY-MM-DD)
        rest.date_of_birth = parsedDate.toISOString().split("T")[0];
      } else {
        delete rest.date_of_birth; // invalid date, remove it
      }
    } else {
      delete rest.date_of_birth; // remove placeholder or empty
    }

    // --- Normalize anniversary ---
    if (rest.anniversary && rest.anniversary !== "string") {
      const parsedDate = new Date(rest.anniversary);
      if (!isNaN(parsedDate)) {
        // Keep only the date (YYYY-MM-DD)
        rest.anniversary = parsedDate.toISOString().split("T")[0];
      } else {
        delete rest.anniversary; // invalid date, remove it
      }
    } else {
      delete rest.anniversary; // remove placeholder or empty
    }

    const dbPayload = {
      ...rest,
      user_id,
      updated_at: new Date().toISOString(),
    };

    const payload = dbPayload;

    // Add created_at only if this is an INSERT
    const { data: existing } = await supabase
      .from("user_info")
      .select("id")
      .eq("user_id", user_id)
      .maybeSingle();

    if (existing) {
      const { id, created_at, ...updatePayload } = payload;
      //const { id, created_at, ...updatePayload } = payload;
      const { data, error } = await supabase
        .from("user_info")
        .update(updatePayload)
        .eq("user_id", user_id)
        .select()
        .single();

      if (error) throw error;
      return data;
    } else {
      // INSERT – include created_at, let DB auto-gen int8 id
      payload.created_at = new Date().toISOString();
      const { data, error } = await supabase
        .from("user_info")
        .insert(payload)
        .select()
        .single();
      if (error) throw error;
      return data;
    }
  } catch (err) {
    console.error("upsertUserInfo error =>", err);
    throw err;
  }
};

/**
 * ✅ UPSERT users
 */
export const updateUserBasicInfo = async (user_id, user_details) => {
  try {
    const dbPayload = {
      first_name: user_details.firstName,
      last_name: user_details.lastName,
      email: user_details.email,
      phone: user_details.phone,
      id: user_id,
      updated_at: new Date().toISOString(),
    };
    const payload = dbPayload;
    //const payload = sanitizePayload(dbPayload, 'users');

    const { data: existing } = await supabase
      .from("users")
      .select("id")
      .eq("id", user_id)
      .maybeSingle();

    if (existing) {
      const { id, ...updatePayload } = payload;
      const { data, error } = await supabase
        .from("users")
        .update(updatePayload)
        .eq("id", user_id)
        .select()
        .single();
      if (error) throw error;
      return data;
    }
  } catch (err) {
    console.error("updateUserBasicInfo error =>", err);
    throw err;
  }
};

/**
 * ✅ UPSERT user_documents
 */
export const upsertUserDocuments = async (user_id, user_documents) => {
  try {
    if (user_documents.expiry_date && user_documents.expiry_date !== "string") {
      const parsedDate = new Date(user_documents.expiry_date);
      if (!isNaN(parsedDate)) {
        user_documents.expiry_date = parsedDate.toISOString().split("T")[0];
      } else {
        delete user_documents.expiry_date;
      }
    } else {
      delete user_documents.expiry_date;
    }

    const dbPayload = {
      passport_number: user_documents.passport_number,
      expiry_date: user_documents.expiry_date,
      adhaar_number: user_documents.aadhar_number,
      pan_card_number: user_documents.pan_card_number,
      issuing_country: user_documents.issuing_country,
      user_id,
      updated_at: new Date().toISOString(),
    };

    const payload = dbPayload;
    //const payload = sanitizePayload(dbPayload, 'user_documents');

    const { data: existing } = await supabase
      .from("user_documents")
      .select("id")
      .eq("user_id", user_id)
      .maybeSingle();

    if (existing) {
      const { id, ...updatePayload } = payload;
      const { data, error } = await supabase
        .from("user_documents")
        .update(updatePayload)
        .eq("user_id", user_id)
        .select()
        .single();
      if (error) throw error;
      return data;
    } else {
      payload.id = uuidv4();
      payload.created_at = new Date().toISOString();
      const { data, error } = await supabase
        .from("user_documents")
        .insert(payload)
        .select()
        .single();
      if (error) throw error;
      return data;
    }
  } catch (err) {
    console.error("upsertUserDocuments error =>", err);
    throw err;
  }
};

export const updateProfileCompletion = async (user_id, isComplete) => {
  const { data, error } = await supabase
    .from("users")
    .update({
      is_profile_complete: isComplete,
      updated_at: new Date().toISOString(),
    })
    .eq("id", user_id);
  if (error) throw error;
  return data;
};

export const getUserDetails = async (user_id) => {
  try {
    // 1. Fetch main user
    const { data: user, error: userErr } = await supabase
      .from("users")
      .select("id, first_name, last_name, phone, email, is_profile_complete")
      .eq("id", user_id)
      .maybeSingle();

    if (userErr) throw userErr;
    if (!user) return null;

    // 2. Fetch user_info
    const { data: info, error: infoErr } = await supabase
      .from("user_info")
      .select(
        `
        gender,
        date_of_birth,
        nationality,
        martial_status,
        anniversary,
        city_of_residency,
        state,
        currency,
        language
      `
      )
      .eq("user_id", user_id)
      .maybeSingle();

    if (infoErr) throw infoErr;

    // 3. Fetch user_documents
    const { data: docs, error: docsErr } = await supabase
      .from("user_documents")
      .select(
        `
        passport_number,
        expiry_date,
        adhaar_number,
        pan_card_number,
        issuing_country
      `
      )
      .eq("user_id", user_id)
      .maybeSingle();

    if (docsErr) throw docsErr;

    // 4. Build response
    return {
      user_id: user.id,
      "general info": {
        first_name: user.first_name || null,
        last_name: user.last_name || null,
        gender: info?.gender || null,
        "Date of Birth": info?.date_of_birth || null,
        Nationality: info?.nationality || null,
        "Marital Status": info?.martial_status || null,
        Anniversary: info?.anniversary || null,
        "City of residency": info?.city_of_residency || null,
        State: info?.state || null,
      },
      "contact details": {
        "mobile number": user.phone || null,
        "Email Id": user.email || null,
      },
      "document details": {
        "passport number": docs?.passport_number || null,
        "expiry date": docs?.expiry_date || null,
        "aadhar number": docs?.adhaar_number || null,
        "pan card number": docs?.pan_card_number || null,
        "issuing country": docs?.issuing_country || null,
      },
      Currency: {
        currency: info?.currency || null,
      },
      Language: {
        language: info?.language || null,
      },
    };
  } catch (err) {
    console.error("getUserDetails error:", err);
    throw err;
  }
};

export default {
  createOrGetUserByPhone,
  getUserById,
  getUserByPhone,
  createOrGetUserByEmail,
  getUserByEmail,
  createOrUpdateUserFromGoogle,
  saveOtpForUser,
  verifyOtpForUser,
  // contact-level helpers
  recordSendAttemptForContact,
  canSendOtpForContact,
  recordVerifyAttemptForContact,
  resetVerifyAttemptsForContact,
  getUserByEmailOrPhone,
  insertUser,
  getUserByEmailAndId,
  upsertUserInfo,
  upsertUserDocuments,
  updateProfileCompletion,
};
