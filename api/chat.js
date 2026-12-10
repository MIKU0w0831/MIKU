const { getUser, json } = require("./_lib");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return json(res, 405, { error: "Method not allowed" });
  try {
    const user = await getUser(req);
    if (!user) return json(res, 401, { error: "請先登入" });
    const key = process.env.OPENAI_API_KEY;
    if (!key) return json(res, 503, { error: "AI API 尚未設定" });
    const incoming = Array.isArray(req.body?.messages) ? req.body.messages : [];
    const messages = incoming.slice(-12).map((item) => {
      if (!item || !["user", "assistant"].includes(item.role) || typeof item.content !== "string" || item.content.length > 2000) {
        throw new Error("Invalid message");
      }
      return { role: item.role, content: item.content };
    });
    if (!messages.length || messages[messages.length - 1].role !== "user") return json(res, 400, { error: "請輸入問題" });
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-6.1-terra",
        messages: [{ role: "system", content: "請用繁體中文回答一般問題。你不是醫療人員，不可診斷或開立治療建議。不要要求個人識別資料。" }, ...messages],
      }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) return json(res, response.status, { error: "AI 服務暫時無法回覆，請稍後再試" });
    const answer = data.choices?.[0]?.message?.content;
    if (typeof answer !== "string") return json(res, 502, { error: "AI 服務未回傳文字" });
    return json(res, 200, { answer });
  } catch (error) {
    return json(res, error.message === "Invalid message" ? 400 : 500, { error: error.message === "Invalid message" ? "訊息格式不正確" : "伺服器發生錯誤" });
  }
};
