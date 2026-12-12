(() => {
  const palettes = {
    sage: { name: "森林綠", primary: "#28765d", bg: "#f5f8f6", paper: "#ffffff", line: "#e7ede9" },
    ocean: { name: "海洋藍", primary: "#276c85", bg: "#f2f7fa", paper: "#ffffff", line: "#e0eaf0" },
    lavender: { name: "薰衣草紫", primary: "#705da8", bg: "#f7f5fb", paper: "#ffffff", line: "#e9e4f2" },
    peach: { name: "暖橘粉", primary: "#b65f58", bg: "#fbf6f3", paper: "#ffffff", line: "#eee4de" },
  };
  const wallpapers = {
    plain: { name: "簡約純色", color: "#f5f8f6", image: "none" },
    sky: { name: "晴空雲朵", color: "#f4f8fd", image: "radial-gradient(ellipse at 95% 2%,rgba(147,197,253,.30),transparent 45%),linear-gradient(150deg,#f5f9ff,#f5f8f6)" },
    sunrise: { name: "日出柔光", color: "#fbf6f4", image: "radial-gradient(ellipse at 90% 0%,rgba(251,191,165,.32),transparent 43%),radial-gradient(ellipse at 8% 88%,rgba(253,230,138,.20),transparent 45%),linear-gradient(150deg,#fff8f2,#f7f8f6)" },
    garden: { name: "森林微光", color: "#f3f8f3", image: "radial-gradient(ellipse at 0% 0%,rgba(134,190,151,.24),transparent 42%),radial-gradient(ellipse at 100% 90%,rgba(189,220,187,.22),transparent 44%),linear-gradient(150deg,#f5faf5,#f4f8f6)" },
    night: { name: "星夜藍", color: "#f2f5fb", image: "radial-gradient(circle at 12% 16%,rgba(114,131,190,.18) 1px,transparent 2px),radial-gradient(circle at 78% 23%,rgba(114,131,190,.14) 1px,transparent 2px),radial-gradient(circle at 60% 83%,rgba(114,131,190,.15) 1px,transparent 2px),linear-gradient(145deg,#f4f5fc,#f2f7fa)" },
  };
  const defaults = { palette: "sage", custom: "#28765d", wallpaper: "plain", musicEnabled: false };
  const root = document.documentElement;
  const key = () => `sleep-journal.theme.${session?.user?.id || "guest"}`;
  let wallpaperUrl = "";

  function apply(theme) {
    const palette = palettes[theme.palette] || palettes.sage;
    const primary = theme.palette === "custom" && /^#[0-9a-f]{6}$/i.test(theme.custom || "") ? theme.custom : palette.primary;
    const wallpaper = wallpapers[theme.wallpaper] || wallpapers.plain;
    root.style.setProperty("--green", primary);
    root.style.setProperty("--mint", `color-mix(in srgb, ${primary} 12%, white)`);
    root.style.setProperty("--line", `color-mix(in srgb, ${primary} 10%, ${palette.line})`);
    root.style.setProperty("--bg", wallpaper.color);
    root.style.setProperty("--paper", palette.paper);
    document.body.style.backgroundColor = wallpaper.color;
    document.body.style.backgroundImage = theme.wallpaper === "custom-upload" && wallpaperUrl ? `linear-gradient(#ffffff38,#ffffff38),url("${wallpaperUrl}")` : wallpaper.image;
    document.body.style.backgroundSize = theme.wallpaper === "custom-upload" ? "cover" : "auto";
    document.body.style.backgroundPosition = "center";
    document.body.style.backgroundAttachment = "fixed";
  }

  function readTheme() {
    try { return { ...defaults, ...JSON.parse(localStorage.getItem(key()) || "{}") }; }
    catch { return { ...defaults }; }
  }

  const style = document.createElement("style");
  style.textContent = `#appearancePanel{z-index:12}#appearancePanel .swatches{display:flex;gap:9px;flex-wrap:wrap;margin:7px 0 14px}#appearancePanel .swatch{width:34px;height:34px;border-radius:50%;border:2px solid white;box-shadow:0 0 0 1px var(--line)}#appearancePanel .swatch[aria-pressed="true"]{box-shadow:0 0 0 2px var(--green)}#appearancePreview{border-radius:12px;padding:13px;background:var(--mint);color:var(--green);margin:13px 0;font-weight:700}`;
  document.head.appendChild(style);

  const button = document.createElement("button");
  button.type = "button";
  button.id = "appearanceBtn";
  button.className = "small";
  button.textContent = "外觀";
  document.querySelector(".topright")?.prepend(button);

  const overlay = document.createElement("div");
  overlay.id = "appearancePanel";
  overlay.className = "overlay hidden";
  overlay.innerHTML = `<div class="panel" role="dialog" aria-modal="true" aria-labelledby="appearanceTitle">
    <div class="head"><div><h2 id="appearanceTitle">自訂外觀</h2><div class="sub">只保存在這個帳號的目前裝置</div></div><button id="appearanceClose" class="small" type="button" aria-label="關閉">關閉</button></div>
    <div class="field"><label for="paletteSelect">主題色</label><select id="paletteSelect"><option value="sage">森林綠</option><option value="ocean">海洋藍</option><option value="lavender">薰衣草紫</option><option value="peach">暖橘粉</option><option value="custom">自訂顏色</option></select></div>
    <div class="field" id="customColorField" style="margin-top:10px"><label for="customColor">選擇自訂主色</label><input id="customColor" type="color" value="#28765d"></div>
    <div class="field" style="margin-top:10px"><label for="wallpaperSelect">桌布</label><select id="wallpaperSelect"><option value="plain">簡約純色</option><option value="sky">晴空雲朵</option><option value="sunrise">日出柔光</option><option value="garden">森林微光</option><option value="night">星夜藍</option><option value="custom-upload">上傳手機圖片</option></select></div>
    <div class="field hidden" id="wallpaperUploadField" style="margin-top:8px"><label for="wallpaperFile">選擇桌布圖片</label><input id="wallpaperFile" type="file" accept="image/*"><div class="hint">圖片只保存在此裝置，不會上傳到 app 或 Supabase。</div></div>
    <div class="field" style="margin-top:10px"><label for="musicFile">手機音樂</label><input id="musicFile" type="file" accept="audio/*"><audio id="personalMusic" controls style="width:100%;margin-top:6px"></audio><button id="clearMusic" class="btn secondary" type="button">移除已選音樂</button><div class="hint">音樂檔只保存在此裝置，不會上傳到 app 或 Supabase。</div></div>
    <div id="appearancePreview">安心睡眠日誌 · 預覽</div>
    <div class="notice">外觀設定只存在此瀏覽器，不會同步到其他手機或上傳到 Supabase。</div>
    <div class="actions"><button id="appearanceSave" class="btn" type="button">套用並儲存</button><button id="appearanceReset" class="btn secondary" type="button">恢復預設</button></div>
  </div>`;
  document.body.appendChild(overlay);

  let current = readTheme();
  apply(current);

  const musicDb = new Promise((resolve, reject) => {
    const request = indexedDB.open("sleep-journal-local-media", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("music", { keyPath: "userKey" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  let musicUrl = "";
  const musicKey = () => session?.user?.id || "guest";
  async function loadMusic() {
    try {
      const db = await musicDb;
      const wallpaperRecord = await new Promise((resolve, reject) => { const tx = db.transaction("music"); const req = tx.objectStore("music").get(`wallpaper:${musicKey()}`); req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error); });
      if (wallpaperRecord?.blob) { if (wallpaperUrl) URL.revokeObjectURL(wallpaperUrl); wallpaperUrl = URL.createObjectURL(wallpaperRecord.blob); apply(readTheme()); }
      const record = await new Promise((resolve, reject) => { const tx = db.transaction("music"); const req = tx.objectStore("music").get(musicKey()); req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error); });
      if (record?.blob) { if (musicUrl) URL.revokeObjectURL(musicUrl); musicUrl = URL.createObjectURL(record.blob); document.querySelector("#personalMusic").src = musicUrl; document.querySelector("#musicFile").setAttribute("aria-label", record.name || "已選音樂"); }
    } catch { /* local media storage may be unavailable in private browsing */ }
  }
  document.querySelector("#musicFile").addEventListener("change", async (event) => {
    const file = event.target.files?.[0]; if (!file) return;
    if (!file.type.startsWith("audio/")) { event.target.value = ""; return; }
    try { const db = await musicDb; await new Promise((resolve, reject) => { const tx = db.transaction("music", "readwrite"); tx.objectStore("music").put({ userKey: musicKey(), name: file.name, blob: file }); tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); }); await loadMusic(); }
    catch { alert("無法在這個瀏覽器儲存音樂檔；請確認裝置空間後重試。"); }
  });
  document.querySelector("#wallpaperFile").addEventListener("change", async (event) => {
    const file = event.target.files?.[0]; if (!file) return;
    if (!file.type.startsWith("image/")) { event.target.value = ""; return; }
    try { const db = await musicDb; await new Promise((resolve, reject) => { const tx = db.transaction("music", "readwrite"); tx.objectStore("music").put({ userKey: `wallpaper:${musicKey()}`, name: file.name, blob: file }); tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); }); if (wallpaperUrl) URL.revokeObjectURL(wallpaperUrl); wallpaperUrl = URL.createObjectURL(file); document.querySelector("#wallpaperSelect").value = "custom-upload"; previewFromControls(); }
    catch { alert("無法在這個瀏覽器儲存圖片；請確認裝置空間後重試。"); }
  });
  document.querySelector("#clearMusic").addEventListener("click", async () => { try { const db = await musicDb; await new Promise((resolve, reject) => { const tx = db.transaction("music", "readwrite"); tx.objectStore("music").delete(musicKey()); tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); }); document.querySelector("#personalMusic").pause(); document.querySelector("#personalMusic").removeAttribute("src"); if (musicUrl) URL.revokeObjectURL(musicUrl); musicUrl = ""; document.querySelector("#musicFile").value = ""; } catch { alert("移除失敗，請重試。"); } });
  loadMusic();

  function previewFromControls() {
    const paletteChoice = document.querySelector("#paletteSelect").value;
    const theme = {
      palette: paletteChoice,
      custom: document.querySelector("#customColor").value,
      wallpaper: document.querySelector("#wallpaperSelect").value,
    };
    document.querySelector("#customColorField").classList.toggle("hidden", paletteChoice !== "custom");
    document.querySelector("#wallpaperUploadField").classList.toggle("hidden", theme.wallpaper !== "custom-upload");
    apply(theme);
    return theme;
  }

  function openPanel() {
    current = readTheme();
    document.querySelector("#paletteSelect").value = current.palette;
    document.querySelector("#customColor").value = current.custom;
    document.querySelector("#wallpaperSelect").value = current.wallpaper;
    previewFromControls();
    overlay.classList.remove("hidden");
  }

  function closePanel() {
    overlay.classList.add("hidden");
    apply(readTheme());
  }

  button.addEventListener("click", openPanel);
  document.querySelector("#appearanceClose").addEventListener("click", closePanel);
  overlay.addEventListener("click", (event) => { if (event.target === overlay) closePanel(); });
  document.addEventListener("keydown", (event) => { if (event.key === "Escape" && !overlay.classList.contains("hidden")) closePanel(); });
  document.querySelector("#paletteSelect").addEventListener("change", previewFromControls);
  document.querySelector("#customColor").addEventListener("input", () => {
    document.querySelector("#paletteSelect").value = "custom";
    previewFromControls();
  });
  document.querySelector("#wallpaperSelect").addEventListener("change", previewFromControls);
  document.querySelector("#appearanceSave").addEventListener("click", () => {
    current = previewFromControls();
    localStorage.setItem(key(), JSON.stringify(current));
    overlay.classList.add("hidden");
  });
  document.querySelector("#appearanceReset").addEventListener("click", () => {
    localStorage.removeItem(key());
    current = { ...defaults };
    apply(current);
    openPanel();
  });

  window.addEventListener("sleep-session-ready", () => apply(readTheme()));
  window.addEventListener("sleep-logout", () => {
    document.querySelector("#personalMusic").pause();
    apply({ ...defaults });
    overlay.classList.add("hidden");
  });
})();
