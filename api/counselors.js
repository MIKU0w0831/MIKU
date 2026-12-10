const { adminRest, getUser, json } = require("./_lib");

module.exports = async function handler(req, res) {
  if (req.method !== "GET") return json(res, 405, { error: "Method not allowed" });
  try {
    const user = await getUser(req);
    if (!user) return json(res, 401, { error: "請先登入" });
    const rows = await adminRest("counselor_accounts?select=user_id,display_name&order=display_name.asc");
    return json(res, 200, { counselors: rows || [] });
  } catch {
    return json(res, 500, { error: "目前無法載入輔導室帳號" });
  }
};
