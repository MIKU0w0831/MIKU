(() => {
  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const query = new URLSearchParams(location.search);
  let qrTimer;
  let sharedData = null;
  const style = document.createElement("style");
  style.textContent = `#counselorSelect{appearance:none;border:1px solid color-mix(in srgb,var(--green) 24%,white);border-radius:10px;background:var(--mint);color:var(--green);font:inherit;font-weight:650;padding:10px 38px 10px 12px;min-height:42px;width:100%;cursor:pointer;background-image:linear-gradient(45deg,transparent 50%,var(--green) 50%),linear-gradient(135deg,var(--green) 50%,transparent 50%);background-position:calc(100% - 17px) 17px,calc(100% - 12px) 17px;background-size:5px 5px;background-repeat:no-repeat}#counselorSelect:focus{outline:2px solid color-mix(in srgb,var(--green) 32%,white);outline-offset:2px}`;
  document.head.appendChild(style);

  function addCards() {
    if (!document.querySelector("#shareCard")) {
      const card = document.createElement("section");
      card.id = "shareCard";
      card.className = "card";
      card.innerHTML = `<div class="head"><div><h2>限時分享給輔導室</h2><div class="sub">限指定帳號、一次使用、5 分鐘後失效</div></div><span class="tag">不分享音檔</span></div>
        <div class="field"><label for="counselorSelect">授權的輔導室帳號</label><select id="counselorSelect"><option value="">載入中…</option></select></div>
        <div class="check" style="margin-top:10px"><input id="shareHealth" type="checkbox"><label for="shareHealth">分享健康記錄（日期、狀態與備註）</label></div>
        <div class="check" style="margin-top:7px"><input id="shareEvents" type="checkbox"><label for="shareEvents">分享睡眠事件摘要（不含裝置代碼）</label></div>
        <div class="field" style="margin-top:10px"><label for="shareDays">資料期間</label><select id="shareDays"><option value="1">最近 1 天</option><option value="7" selected>最近 7 天</option><option value="30">最近 30 天</option></select></div>
        <div class="field" style="margin-top:10px"><label for="shareLabel">給輔導室辨認用的稱呼／約定代碼（選填）</label><input id="shareLabel" maxlength="40" placeholder="可以留空；不必填全名"></div>
        <button id="makeShare" class="btn" type="button" style="margin-top:12px">產生分享 QR Code</button><div id="shareStatus" class="status" aria-live="polite"></div>
        <div id="shareQrArea" class="hidden" style="text-align:center;margin-top:12px"><canvas id="shareQr"></canvas><div id="shareExpiry" class="meta"></div></div>`;
      document.querySelector("aside")?.prepend(card);
    }

    if (!document.querySelector("#incomingShare")) {
      const box = document.createElement("section");
      box.id = "incomingShare";
      box.className = "card hidden";
      box.innerHTML = `<div class="head"><div><h2>輔導室資料分享</h2><div class="sub">先登入輔導室授權帳號，再確認讀取</div></div></div>
        <button id="redeemShare" class="btn" type="button">讀取這份分享</button><div id="incomingStatus" class="status" aria-live="polite"></div>
        <pre id="sharedPreview" class="hidden" style="white-space:pre-wrap;overflow-wrap:anywhere;max-height:300px;overflow:auto;background:#f7faf8;padding:12px;border-radius:10px"></pre>
        <button id="downloadShared" class="btn secondary hidden" type="button" style="margin-top:8px">下載這份資料</button>`;
      document.querySelector(".hero")?.after(box);
    }
    document.querySelector("#makeShare")?.addEventListener("click", createShare);
    document.querySelector("#redeemShare")?.addEventListener("click", redeemShare);
    document.querySelector("#downloadShared")?.addEventListener("click", downloadShared);
  }

  async function accessToken() {
    if (!session?.access_token) throw new Error("請先登入");
    if (session.expires_at && session.expires_at * 1000 < Date.now() + 60000) {
      if (!session.refresh_token) throw new Error("登入已過期，請重新登入");
      const fresh = await auth("token?grant_type=refresh_token", { refresh_token: session.refresh_token });
      session = { ...fresh, user: fresh.user || session.user };
      localStorage.setItem("sleep-public.session", JSON.stringify(session));
    }
    return session.access_token;
  }

  async function callApi(path, body) {
    const token = await accessToken();
    const response = await fetch(path, {
      method: body ? "POST" : "GET",
      headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "請求失敗");
    return result;
  }

  async function loadCounselors() {
    const select = document.querySelector("#counselorSelect");
    if (!select || !session?.access_token) return;
    try {
      const { counselors } = await callApi("/api/counselors");
      select.innerHTML = counselors.length
        ? '<option value="">請選擇輔導室帳號</option>' + counselors.map((c) => `<option value="${esc(c.user_id)}">${esc(c.display_name)}</option>`).join("")
        : '<option value="">目前尚未設定授權帳號</option>';
    } catch (error) {
      select.innerHTML = '<option value="">無法載入帳號</option>';
      document.querySelector("#shareStatus").textContent = error.message;
    }
  }

  function loadQrLibrary() {
    if (window.QRCode) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "/vendor/qrcode.min.js";
      script.referrerPolicy = "no-referrer";
      script.onload = resolve;
      script.onerror = () => reject(new Error("QR 元件載入失敗，請檢查網路後重試"));
      document.head.appendChild(script);
    });
  }

  async function createShare() {
    const status = document.querySelector("#shareStatus");
    const counselorId = document.querySelector("#counselorSelect")?.value;
    const includeHealth = document.querySelector("#shareHealth")?.checked;
    const includeEvents = document.querySelector("#shareEvents")?.checked;
    if (!counselorId) { status.textContent = "請選擇已授權的輔導室帳號"; return; }
    if (!includeHealth && !includeEvents) { status.textContent = "請至少選擇一種資料"; return; }
    const counselorName = document.querySelector("#counselorSelect option:checked")?.textContent || "已選輔導室帳號";
    const selected = [includeHealth && "健康記錄（日期、狀態、備註）", includeEvents && "睡眠聲音事件摘要"].filter(Boolean).join("、");
    const days = Number(document.querySelector("#shareDays").value);
    const label = document.querySelector("#shareLabel").value.trim();
    if (!window.confirm(`請確認分享內容：\n\n對象：${counselorName}\n資料：${selected}\n期間：最近 ${days} 天\n稱呼／代碼：${label || "未提供"}\n\n分享碼限該帳號使用一次，5 分鐘後失效。確定產生 QR Code 嗎？`)) return;
    try {
      status.textContent = "正在建立限時分享…";
      const share = await callApi("/api/create-share", {
        counselorId, includeHealth, includeEvents,
        days,
        shareLabel: label,
      });
      await loadQrLibrary();
      const link = new URL(location.pathname, location.origin);
      link.searchParams.set("share", share.token);
      await window.QRCode.toCanvas(document.querySelector("#shareQr"), link.toString(), { width: 240, margin: 2, errorCorrectionLevel: "M" });
      document.querySelector("#shareQrArea").classList.remove("hidden");
      const expiry = new Date(share.expires_at);
      document.querySelector("#shareExpiry").textContent = `僅限所選帳號使用一次，於 ${expiry.toLocaleTimeString()} 失效。不要把 QR 圖片傳給別人。`;
      status.textContent = "QR Code 已建立。請讓指定輔導室帳號在 5 分鐘內掃描。";
      clearTimeout(qrTimer);
      qrTimer = setTimeout(() => {
        document.querySelector("#shareQrArea").classList.add("hidden");
        status.textContent = "QR Code 已逾時；如仍要分享，請重新產生。";
      }, Math.max(0, expiry.getTime() - Date.now()));
    } catch (error) {
      status.textContent = error.message;
    }
  }

  async function redeemShare() {
    const token = query.get("share");
    const status = document.querySelector("#incomingStatus");
    if (!token) { status.textContent = "網址內沒有分享碼"; return; }
    try {
      status.textContent = "正在驗證帳號與分享碼…";
      sharedData = await callApi("/api/redeem-share", { token });
      const summary = {
        share_label: sharedData.share_label || "未提供稱呼／代碼",
        shared_from: sharedData.shared_from,
        health_records: sharedData.health,
        sleep_events: sharedData.events,
      };
      document.querySelector("#sharedPreview").textContent = JSON.stringify(summary, null, 2);
      document.querySelector("#sharedPreview").classList.remove("hidden");
      document.querySelector("#downloadShared").classList.remove("hidden");
      document.querySelector("#redeemShare").disabled = true;
      status.textContent = "資料已交給目前登入的授權輔導室帳號；分享碼已作廢。";
      history.replaceState(null, "", location.pathname);
      query.delete("share");
    } catch (error) {
      status.textContent = error.message;
    }
  }

  function downloadShared() {
    if (!sharedData) return;
    const blob = new Blob([JSON.stringify(sharedData, null, 2)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "student-shared-sleep-records.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  addCards();
  window.addEventListener("sleep-session-ready", () => {
    loadCounselors();
    if (query.has("share")) document.querySelector("#incomingShare")?.classList.remove("hidden");
  });
  Promise.resolve(window.sleepConfigReady).then(() => {
    if (session?.access_token) {
      loadCounselors();
      if (query.has("share")) document.querySelector("#incomingShare")?.classList.remove("hidden");
    }
  });
  window.addEventListener("sleep-logout", () => {
    sharedData = null;
    clearTimeout(qrTimer);
    document.querySelector("#shareQrArea")?.classList.add("hidden");
    document.querySelector("#sharedPreview")?.classList.add("hidden");
    document.querySelector("#downloadShared")?.classList.add("hidden");
    document.querySelector("#redeemShare")?.removeAttribute("disabled");
    if (document.querySelector("#sharedPreview")) document.querySelector("#sharedPreview").textContent = "";
    if (document.querySelector("#shareStatus")) document.querySelector("#shareStatus").textContent = "";
    if (document.querySelector("#incomingStatus")) document.querySelector("#incomingStatus").textContent = "";
  });
})();
