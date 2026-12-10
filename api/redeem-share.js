const { createHash } = require("node:crypto");
const { adminRest, getUser, json } = require("./_lib");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return json(res, 405, { error: "Method not allowed" });
  try {
    const user = await getUser(req);
    if (!user) return json(res, 401, { error: "請先登入" });
    const token = String(req.body?.token || "");
    if (!/^[A-Za-z0-9_-]{40,50}$/.test(token)) return json(res, 400, { error: "QR 分享碼格式不正確" });

    const counselors = await adminRest(`counselor_accounts?select=user_id&user_id=eq.${encodeURIComponent(user.id)}&limit=1`);
    if (!counselors?.length) return json(res, 403, { error: "此帳號未獲授權為輔導室帳號；分享碼仍可由正確帳號使用" });

    const tokenHash = createHash("sha256").update(token).digest("hex");
    const now = new Date().toISOString();
    const query = `data_shares?select=id,student_user_id,counselor_user_id,include_health,include_events,share_label,start_date,expires_at&token_hash=eq.${tokenHash}&counselor_user_id=eq.${encodeURIComponent(user.id)}&used_at=is.null&expires_at=gt.${encodeURIComponent(now)}&limit=1`;
    const found = await adminRest(query);
    if (!found?.length) return json(res, 410, { error: "分享碼已用過、已過期，或不是給此輔導室帳號的" });

    const share = found[0];
    const claimed = await adminRest(`data_shares?id=eq.${encodeURIComponent(share.id)}&used_at=is.null&expires_at=gt.${encodeURIComponent(now)}`, "PATCH", { used_at: now });
    if (!claimed?.length) return json(res, 410, { error: "分享碼已被使用或已過期" });

    const owner = encodeURIComponent(share.student_user_id);
    const until = encodeURIComponent(new Date().toISOString());
    const health = share.include_health
      ? await adminRest(`health_records?select=record_date,symptom,note&user_id=eq.${owner}&record_date=gte.${encodeURIComponent(share.start_date)}&record_date=lte.${encodeURIComponent(new Date().toISOString().slice(0, 10))}&order=record_date.desc&limit=100`)
      : [];
    const events = share.include_events
      ? await adminRest(`sleep_events?select=event_type,confidence,duration_ms,happened_at&user_id=eq.${owner}&happened_at=gte.${encodeURIComponent(share.start_date + "T00:00:00Z")}&happened_at=lte.${until}&order=happened_at.desc&limit=300`)
      : [];
    return json(res, 200, { health: health || [], events: events || [], share_label: share.share_label, shared_from: share.start_date, redeemed_at: now });
  } catch {
    return json(res, 500, { error: "讀取分享資料時發生錯誤" });
  }
};
