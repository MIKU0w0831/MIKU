(() => {
  const RADARCHAR = "6b8d0004-8453-4f4b-a6b7-9eaf28a1d4a1";
  let connected = false;
  const card = document.createElement("section");
  card.className = "card";
  card.id = "radarCard";
  card.innerHTML = `<div class="head"><div><h2>毫米波雷達睡眠摘要</h2><div class="sub">DFRobot C1001 · 不儲存心率或原始雷達訊號</div></div></div><div id="radarDeviceStatus" class="notice">ESP32 狀態：尚未連線</div><div id="radarTrend" class="radar-trend"></div><div id="radarList" class="empty">尚無雷達摘要</div><div id="radarStatus" class="status">連接裝置後接收睡眠摘要</div>`;
  const trendStyle = document.createElement("style");
  trendStyle.textContent = `#radarTrend{margin:10px 0 14px}.trend-title{font-size:12px;font-weight:700;margin:0 0 8px}.trend-grid{display:grid;grid-template-columns:repeat(7,minmax(28px,1fr));gap:6px;align-items:end}.trend-col{text-align:center;font-size:10px;color:var(--muted)}.trend-bar-wrap{height:64px;display:flex;align-items:end;justify-content:center}.trend-bar{width:70%;max-width:25px;min-height:2px;border-radius:5px 5px 2px 2px;background:var(--green);opacity:.82}.trend-resp{font-size:9px;margin-top:3px}.trend-legend{font-size:10px;color:var(--muted);margin-top:5px}`;
  document.head.appendChild(trendStyle);
  document.querySelector("aside")?.prepend(card);

  async function load() {
    if (!session?.access_token || !cfg?.url) return;
    try {
      const response = await fetch(`${cfg.url}/rest/v1/radar_sleep_summaries?select=id,device_id,sleep_state,respiration_rate,movement_state,movement_range,sleep_quality_score,out_of_bed_minutes,out_of_bed_count,turnover_count,happened_at&order=happened_at.desc&limit=500`, { headers: { apikey: cfg.key, Authorization: `Bearer ${session.access_token}` } });
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        if (response.status === 401 || response.status === 403) throw Error("登入狀態或資料表權限有問題");
        if (response.status === 404 || error.code === "PGRST205") throw Error("找不到雷達資料表；請在 Supabase 執行 add-radar-summaries.sql");
        throw Error(error.message || "讀取雷達摘要失敗");
      }
      const rows = await response.json();
      const list = document.querySelector("#radarList");
      renderTrend(rows);
      const today = new Date().toLocaleDateString("sv-SE");
      const todayRows = rows.filter((r) => new Date(r.happened_at).toLocaleDateString("sv-SE") === today);
      const latest = rows[0]?.happened_at ? new Date(rows[0].happened_at).toLocaleTimeString() : "尚未收到";
      const connectionText = connected ? "已連線" : "未連線";
      document.querySelector("#radarDeviceStatus").textContent = `ESP32 ${connectionText} · 今日摘要 ${todayRows.length} 筆 · 最近接收 ${latest}`;
      list.className = rows.length ? "" : "empty";
      list.innerHTML = rows.length ? rows.slice(0, 10).map((r) => `<div class="row"><div><strong>${new Date(r.happened_at).toLocaleString()}</strong><div class="meta">${r.sleep_state || "睡眠狀態未提供"} · 呼吸 ${r.respiration_rate ?? "—"}/分 · 體動 ${r.movement_state ?? "—"}</div><div class="meta">睡眠分數 ${r.sleep_quality_score ?? "—"} · 離床 ${r.out_of_bed_count ?? "—"} 次 · 翻身 ${r.turnover_count ?? "—"} 次</div></div></div>`).join("") : "尚無雷達摘要";
    } catch (error) { document.querySelector("#radarDeviceStatus").textContent = `資料狀態：${error.message}`; document.querySelector("#radarStatus").textContent = error.message; }
  }

  function renderTrend(rows) {
    const days = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) { const d = new Date(now); d.setDate(d.getDate() - i); days.push(d.toLocaleDateString("sv-SE")); }
    const html = days.map((day) => {
      const same = rows.filter((r) => new Date(r.happened_at).toLocaleDateString("sv-SE") === day);
      const scores = same.map((r) => r.sleep_quality_score).filter(Number.isFinite);
      const resp = same.map((r) => r.respiration_rate).filter(Number.isFinite);
      const score = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;
      const rate = resp.length ? Math.round(resp.reduce((a, b) => a + b, 0) / resp.length) : null;
      return `<div class="trend-col"><div class="trend-bar-wrap" title="睡眠分數 ${score ?? "無資料"}"><div class="trend-bar" style="height:${score ?? 2}%"></div></div><div>${day.slice(5)}</div><div class="trend-resp">呼吸 ${rate ?? "—"}</div></div>`;
    }).join("");
    document.querySelector("#radarTrend").innerHTML = `<div class="trend-title">最近 7 天摘要</div><div class="trend-grid">${html}</div><div class="trend-legend">柱狀為雷達回報的睡眠分數（每日平均）；呼吸速率為次／分。</div>`;
  }

  async function saveRadar(value) {
    const n = (v, min, max) => Number.isInteger(v) && v >= min && v <= max ? v : null;
    const body = {
      device_id: deviceId,
      sleep_state: typeof value.sleepState === "string" ? value.sleepState.slice(0, 24) : null,
      respiration_rate: n(value.averageRespiration, 0, 100),
      movement_state: typeof value.movementState === "string" ? value.movementState.slice(0, 24) : null,
      movement_range: n(value.movementRange, 0, 100),
      sleep_quality_score: n(value.sleepQualityScore, 0, 100),
      out_of_bed_minutes: n(value.timeOutOfBed, 0, 1440),
      out_of_bed_count: n(value.exitCount, 0, 1000),
      turnover_count: n(value.turnOverCount, 0, 1000),
      happened_at: typeof value.happenedAt === "string" && Number.isFinite(Date.parse(value.happenedAt)) ? new Date(value.happenedAt).toISOString() : new Date().toISOString(),
    };
    const response = await fetch(`${cfg.url}/rest/v1/radar_sleep_summaries`, { method: "POST", headers: { apikey: cfg.key, Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json", Prefer: "return=minimal" }, body: JSON.stringify(body) });
    if (!response.ok) throw Error("無法儲存雷達摘要；請執行 supabase/add-radar-summaries.sql");
    document.querySelector("#radarStatus").textContent = "已接收並儲存雷達摘要（不含心率）。";
    await load();
  }

  window.addEventListener("sleep-session-ready", load);
  if (session?.access_token) load();
  window.addEventListener("sleep-ble-ready", async (event) => {
    connected = true;
    document.querySelector("#radarDeviceStatus").textContent = "ESP32 狀態：已連線，等待雷達摘要";
    try {
      const characteristic = await event.detail.service.getCharacteristic(RADARCHAR);
      await characteristic.startNotifications();
      characteristic.addEventListener("characteristicvaluechanged", async (e) => {
        try { const text = new TextDecoder().decode(e.target.value); await saveRadar(JSON.parse(text)); document.querySelector("#radarDeviceStatus").textContent = `ESP32 狀態：已連線 · 最後收到 ${new Date().toLocaleTimeString()}`; }
        catch (error) { document.querySelector("#radarStatus").textContent = `雷達資料格式錯誤：${error.message}`; }
      });
      document.querySelector("#radarStatus").textContent = "已連線雷達摘要通道，等待 ESP32 通知。";
    } catch { document.querySelector("#radarDeviceStatus").textContent = "ESP32 已連線 · 韌體尚未提供雷達摘要資料"; document.querySelector("#radarStatus").textContent = "ESP32 尚未提供雷達摘要資料通道；請更新韌體。"; }
  });
  window.addEventListener("sleep-device-packet", (event) => {
    document.querySelector("#radarDeviceStatus").textContent = `ESP32 狀態：已連線 · 最後收到聲音事件 ${new Date(event.detail.receivedAt).toLocaleTimeString()}`;
  });
  window.addEventListener("sleep-device-disconnected", () => { connected = false; load(); });
  window.addEventListener("sleep-logout", () => { connected = false; document.querySelector("#radarDeviceStatus").textContent = "ESP32 未連線 · 請登入並連接裝置"; });
})();
