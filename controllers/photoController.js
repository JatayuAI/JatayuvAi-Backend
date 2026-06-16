import axios from "axios";

/**
 * Proxy Google Places Photo API safely for serverless environments
 * Example:
 *   GET /api/place-photo?ref=PHOTO_REF&maxwidth=400
 */
export async function placePhoto(req, res) {
  try {
    const ref = req.query.ref || req.query.photoRef;
    const maxwidth = req.query.maxwidth || req.query.maxWidth || 400;
    const API_KEY = process.env.GOOGLE_API_KEY;

    if (!ref) {
      return res.status(400).json({
        message: "Missing photo ref (ref)"
      });
    }

    if (!API_KEY) {
      return res.status(500).json({
        message: "Server missing GOOGLE_API_KEY"
      });
    }

    const response = await axios.get(
      "https://maps.googleapis.com/maps/api/place/photo",
      {
        params: {
          photoreference: ref,
          maxwidth,
          key: API_KEY
        },
        responseType: "arraybuffer", // ✅ DO NOT STREAM
        maxRedirects: 5,             // ✅ Google uses redirects
        timeout: 8000,
        validateStatus: status => status >= 200 && status < 500
      }
    );

    const contentType = response.headers["content-type"];

    // ❌ Google returned HTML or error
    if (!contentType || !contentType.startsWith("image/")) {
      console.error("Invalid photo response", {
        status: response.status,
        contentType
      });

      return res.status(502).json({
        message: "Invalid image response from Google"
      });
    }

    res.setHeader("Content-Type", contentType);
    res.setHeader("Content-Length", response.data.length);

    // 🌍 Cache aggressively (let CDN handle it)
    res.setHeader(
      "Cache-Control",
      "public, max-age=86400, s-maxage=604800, immutable"
    );

    return res.status(200).send(response.data);
  } catch (err) {
    console.error("Place photo proxy error", {
      message: err.message,
      code: err.code,
      status: err.response?.status
    });

    return res.status(502).json({
      message: "Unable to fetch photo"
    });
  }
}
