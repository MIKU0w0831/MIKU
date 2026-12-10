const { SUPABASE_URL, json } = require("./_lib");

module.exports = async function handler(req, res) {
  if (req.method !== "GET") return json(res, 405, { error: "Method not allowed" });
  const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!SUPABASE_URL || !publishableKey) return json(res, 503, { error: "App backend is not configured" });
  return json(res, 200, { url: SUPABASE_URL, publishableKey });
};
