(() => {
  const RADARCHAR = "6b8d0004-8453-4f4b-a6b7-9eaf28a1d4a1";
  const card = document.createElement("section");
  card.className = "card";
  card.id = "radarCard";
  card.innerHTML = `<div class="head"><div><h2>毫米波雷達睡眠摘要</h2><div class="sub">DFRobot C1001 · 不儲存心率或原始雷達訊號</div></div></div><div id="radarList" class="empty">尚無雷達摘要</div><div id="radarStatus" class="status">連接 ESP32 BLE 後接收睡眠摘要</div>`;
  document.querySelector("aside")?.prepend(card);

  async function load() {
    if (!session?.access_token || !cfg?.url) return;
    try {
      const response = await fetch(`${cfg.url}/rest/v1/radar_sleep_summaries?select=id,device_id,sleep_state,respiration_rate,movement_state,movement_range,sleep_quality_score,out_of_bed_minutes,out_of_bed_count,turnover_count,happened_at&order=happened_at.desc&limit=10`, { headers: { apikey: cfg.key, Authorization: `Bearer ${session.access_token}` } });
      if (!response.ok) throw Error("請確認已執行雷達資料表 SQL");
      const rows = await response.json();
      const list = document.querySelector("#radarList");
      list.className = rows.length ? "" : "empty";
      list.innerHTML = rows.length ? rows.map((r) => `<div class="row"><div><strong>${new Date(r.happened_at).toLocaleString()}</strong><div class="meta">${r.sleep_state || "睡眠狀態未提供"} · 呼吸 ${r.respiration_rate ?? "—"}/分 · 體動 ${r.movement_state ?? "—"}</div><div class="meta">睡眠分數 ${r.sleep_quality_score ?? "—"} · 離床 ${r.out_of_bed_count ?? "—"} 次 · 翻身 ${r.turnover_count ?? "—"} 次</div></div></div>`).join("") : "尚無雷達摘要";
    } catch (error) { document.querySelector("#radarStatus").textContent = error.message; }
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
    try {
      const characteristic = await event.detail.service.getCharacteristic(RADARCHAR);
      await characteristic.startNotifications();
      characteristic.addEventListener("characteristicvaluechanged", async (e) => {
        try { const text = new TextDecoder().decode(e.target.value); await saveRadar(JSON.parse(text)); }
        catch (error) { document.querySelector("#radarStatus").textContent = `雷達資料格式錯誤：${error.message}`; }
      });
      document.querySelector("#radarStatus").textContent = "已連線雷達摘要通道，等待 ESP32 通知。";
    } catch { document.querySelector("#radarStatus").textContent = "ESP32 尚未提供雷達摘要 BLE 特徵值；請更新韌體。"; }
  });
})();
