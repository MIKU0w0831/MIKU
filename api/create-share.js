const { createHash, randomBytes } = require("node:crypto");
const { adminRest, getUser, json } = require("./_lib");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return json(res, 405, { error: "Method not allowed" });
  try {
    const user = await getUser(req);
    if (!user) return json(res, 401, { error: "請先登入" });
    const { counselorId, includeHealth, includeEvents, days, shareLabel } = req.body || {};
    const rangeDays = Number(days);
    if (typeof counselorId !== "string" || !/^[0-9a-f-]{36}$/i.test(counselorId) ||
        typeof includeHealth !== "boolean" || typeof includeEvents !== "boolean" ||
        (!includeHealth && !includeEvents) || ![1, 7, 30].includes(rangeDays) ||
        (shareLabel != null && (typeof shareLabel !== "string" || shareLabel.length > 40))) {
      return json(res, 400, { error: "分享設定不正確" });
    }

    const counselors = await adminRest(`counselor_accounts?select=user_id&user_id=eq.${encodeURIComponent(counselorId)}&limit=1`);
    if (!counselors?.length) return json(res, 403, { error: "指定帳號不是已授權的輔導室帳號" });

    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const recent = await adminRest(`data_shares?select=id&student_user_id=eq.${encodeURIComponent(user.id)}&created_at=gte.${encodeURIComponent(since)}`);
    if ((recent || []).length >= 5) return json(res, 429, { error: "今天建立的分享次數已達上限，請明天再試" });

    const rawToken = randomBytes(32).toString("base64url");
    const tokenHash = createHash("sha256").update(rawToken).digest("hex");
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();
    const startDate = new Date(Date.now() - rangeDays * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    await adminRest("data_shares", "POST", {
      student_user_id: user.id,
      counselor_user_id: counselorId,
      token_hash: tokenHash,
      include_health: Boolean(includeHealth),
      include_events: Boolean(includeEvents),
      share_label: shareLabel?.trim() || null,
      start_date: startDate,
      expires_at: expiresAt,
    });
    return json(res, 200, { token: rawToken, expires_at: expiresAt });
  } catch {
    return json(res, 500, { error: "無法建立分享，請確認 Supabase 分享資料表已設定" });
  }
};
