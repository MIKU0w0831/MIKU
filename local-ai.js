(() => {
  const card = [...document.querySelectorAll(".card")].find((item) => item.querySelector("h2")?.textContent.trim() === "AI 對話");
  if (!card) return;
  const settingKey = "sleep-journal.local-lmstudio";
  const defaults = { url: "http://localhost:1234/v1", model: "", token: "" };
  const read = () => { try { return { ...defaults, ...JSON.parse(localStorage.getItem(settingKey) || "{}") }; } catch { return { ...defaults }; } };
  let settings = read();
  const style = document.createElement("style");
  style.textContent = `#localAiDialog{z-index:14}#localAiDialog .field{margin:12px 0}#localAiDialog .field input{border:1px solid var(--line);border-radius:10px;background:#fbfcfb;padding:10px 12px;color:var(--ink);width:100%}#localAiDialog .actions{flex-wrap:wrap}`;
  document.head.appendChild(style);
  const head = card.querySelector(".head");
  const openButton = document.createElement("button");
  openButton.className = "btn secondary";
  openButton.type = "button";
  openButton.textContent = "本地 AI 設定";
  head?.append(openButton);
  const note = card.querySelector(".notice");
  if (note) note.textContent = "對話只會送到你設定的 LM Studio 本地伺服器，不附上健康記錄。手機使用時，請填電腦的區域網路位址。";

  const dialog = document.createElement("div");
  dialog.id = "localAiDialog";
  dialog.className = "overlay hidden";
  dialog.innerHTML = `<div class="panel" role="dialog" aria-modal="true" aria-labelledby="localAiTitle"><div class="head"><div><h2 id="localAiTitle">LM Studio 本地連線</h2><div class="sub">設定只存在目前裝置</div></div><button type="button" id="localAiClose" class="small">關閉</button></div><div class="field"><label for="lmUrl">伺服器 API 網址</label><input id="lmUrl" type="url" placeholder="http://localhost:1234/v1"><div class="hint">電腦用 localhost；手機請用電腦的區域網路 IP，例如 http://192.168.1.20:1234/v1。</div></div><div class="field"><label for="lmModel">模型 ID</label><input id="lmModel" autocomplete="off" placeholder="按測試連線讀取模型"></div><div class="field"><label for="lmToken">伺服器 Token（如果有設定）</label><input id="lmToken" type="password" autocomplete="off" placeholder="可留空"></div><div class="actions"><button type="button" class="btn secondary" id="lmTest">測試連線／讀取模型</button><button type="button" class="btn" id="lmSave">儲存設定</button></div><div id="lmStatus" class="status" aria-live="polite"></div><div class="notice">手機和電腦要在同一個可信任的 Wi‑Fi。LM Studio 要開啟區域網路服務和 CORS；不要把伺服器開放到公共網路。</div></div>`;
  document.body.append(dialog);
  const $ = (selector) => dialog.querySelector(selector);
  const close = () => dialog.classList.add("hidden");
  function open() { settings = read(); $("#lmUrl").value = settings.url; $("#lmModel").value = settings.model; $("#lmToken").value = settings.token; $("#lmStatus").textContent = ""; dialog.classList.remove("hidden"); }
  openButton.addEventListener("click", open);
  $("#localAiClose").addEventListener("click", close);
  dialog.addEventListener("click", (event) => { if (event.target === dialog) close(); });
  function endpoint() { return $("#lmUrl").value.trim().replace(/\/+$/, ""); }
  function fetchOptions(url, init = {}) {
    const parsed = new URL(url);
    const host = parsed.hostname;
    const targetAddressSpace = host === "localhost" || host === "127.0.0.1" || host === "::1" ? "loopback" : /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host) ? "local" : undefined;
    const headers = { "Content-Type": "application/json" };
    const token = $("#lmToken").value.trim();
    if (token) headers.Authorization = `Bearer ${token}`;
    return { ...init, headers: { ...headers, ...(init.headers || {}) }, ...(targetAddressSpace ? { targetAddressSpace } : {}) };
  }
  $("#lmTest").addEventListener("click", async () => {
    try {
      const base = endpoint();
      if (!/^https?:\/\//i.test(base)) throw Error("請輸入完整網址，需以 http:// 或 https:// 開頭");
      $("#lmStatus").textContent = "正在連線…若瀏覽器詢問本地網路權限，請允許。";
      const response = await fetch(`${base}/models`, fetchOptions(`${base}/models`, { method: "GET" }));
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw Error(data.error?.message || `伺服器回應 ${response.status}`);
      const models = data.data || data.models || [];
      if (!models.length) throw Error("已連上伺服器，但沒有載入中的模型");
      if (!$("#lmModel").value.trim()) $("#lmModel").value = models[0].id || models[0].name || "";
      $("#lmStatus").textContent = `連線成功。可用模型：${models.map((item) => item.id || item.name).join("、")}`;
    } catch (error) { $("#lmStatus").textContent = `連線失敗：${error.message}。請確認 LM Studio 伺服器、CORS、網址和網路權限。`; }
  });
  $("#lmSave").addEventListener("click", () => {
    const url = endpoint(); const name = $("#lmModel").value.trim();
    if (!/^https?:\/\//i.test(url) || !name) { $("#lmStatus").textContent = "請填伺服器網址和模型 ID，或先按測試連線。"; return; }
    settings = { url, model: name, token: $("#lmToken").value.trim() };
    localStorage.setItem(settingKey, JSON.stringify(settings));
    $("#chatStatus").textContent = `已設定本地模型：${name}`;
    close();
  });

  document.querySelector("#chatForm").onsubmit = async (event) => {
    event.preventDefault();
    const text = document.querySelector("#chatInput").value.trim();
    if (!text) return;
    settings = read();
    if (!settings.model) { $("#lmStatus").textContent = "請先填 LM Studio 伺服器網址和模型 ID。"; open(); return; }
    document.querySelector("#chatInput").value = "";
    addBubble("user", text);
    chat.push({ role: "user", content: text });
    document.querySelector("#chatStatus").textContent = "等待本地模型回覆…";
    try {
      const url = `${settings.url.replace(/\/+$/, "")}/chat/completions`;
      const response = await fetch(url, fetchOptions(url, { method: "POST", body: JSON.stringify({ model: settings.model, messages: chat.slice(-12), temperature: 0.6 }) }));
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw Error(data.error?.message || `模型伺服器回應 ${response.status}`);
      const answer = data.choices?.[0]?.message?.content;
      if (typeof answer !== "string") throw Error("模型沒有回傳文字");
      chat.push({ role: "assistant", content: answer });
      addBubble("assistant", answer);
      document.querySelector("#chatStatus").textContent = "本地模型回覆完成";
    } catch (error) {
      document.querySelector("#chatStatus").textContent = `本地 AI 連線失敗：${error.message}。請確認 LM Studio 正在執行、模型已載入，且此裝置可連到伺服器。`;
    }
  };
  if (!settings.model) document.querySelector("#chatStatus").textContent = "請先按「本地 AI 設定」連接 LM Studio。";
})();
