(() => {
  const deviceBox = document.querySelector(".devicebox");
  const radarCard = document.querySelector("#radarCard");
  if (!deviceBox || !radarCard) return;
  const deviceCard = deviceBox.closest(".card");
  const label = document.querySelector("#deviceLabel");
  const helper = deviceBox.querySelector(":scope > .sub");
  const nfc = document.querySelector("#nfcBtn");
  const connect = document.querySelector("#bleBtn");
  const status = document.querySelector("#deviceStatus");
  const radarStatus = document.querySelector("#radarStatus");
  const radarDeviceStatus = document.querySelector("#radarDeviceStatus");
  const radarTrend = document.querySelector("#radarTrend");
  const radarList = document.querySelector("#radarList");
  if (![label, helper, nfc, connect, status, radarStatus, radarDeviceStatus, radarTrend, radarList].every(Boolean)) return;

  const style = document.createElement("style");
  style.textContent = `#radarFlow{margin-top:12px}.radar-viewport{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;overscroll-behavior-x:contain;border:1px solid var(--line);border-radius:14px;background:var(--paper)}.radar-viewport::-webkit-scrollbar{display:none}.radar-slide{flex:0 0 100%;min-width:100%;scroll-snap-align:start;padding:15px}.radar-slide h3{margin:0 0 5px;font-size:15px}.radar-slide p{margin:0 0 13px;color:var(--muted);font-size:12px}.radar-slide .btn{width:100%}.radar-navigation{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:9px}.radar-dots{display:flex;gap:5px}.radar-dot{width:9px;height:9px;min-height:9px;padding:0;border:0;border-radius:50%;background:var(--line)}.radar-dot[aria-current=true]{background:var(--green);width:20px;border-radius:99px}`;
  document.head.appendChild(style);

  connect.textContent = "連接裝置";
  const flow = document.createElement("div");
  flow.id = "radarFlow";
  flow.innerHTML = `<div class="radar-viewport" aria-label="裝置連線與雷達摘要"></div><div class="radar-navigation"><button type="button" class="btn secondary" id="radarPrev">上一步</button><div class="radar-dots"><button type="button" class="radar-dot" aria-label="裝置選擇"></button><button type="button" class="radar-dot" aria-label="毫米波雷達摘要"></button></div><button type="button" class="btn secondary" id="radarNext">看雷達摘要</button></div>`;
  const viewport = flow.querySelector(".radar-viewport");
  const selectSlide = document.createElement("section");
  selectSlide.className = "radar-slide";
  selectSlide.innerHTML = `<h3>選擇裝置</h3><p>先用手機感應 ESP32 上的 NFC 標籤。</p>`;
  selectSlide.append(label, helper, nfc, status);
  const summarySlide = document.createElement("section");
  summarySlide.className = "radar-slide";
  summarySlide.innerHTML = `<h3>毫米波雷達睡眠摘要</h3><p>連接裝置後接收 C1001 摘要。</p>`;
  summarySlide.append(connect, radarDeviceStatus, radarTrend, radarList, radarStatus);
  viewport.append(selectSlide, summarySlide);
  radarCard.append(flow);
  deviceCard?.remove();

  const dots = [...flow.querySelectorAll(".radar-dot")];
  function go(index) { const next = Math.max(0, Math.min(1, index)); viewport.scrollTo({ left: next * viewport.clientWidth, behavior: "smooth" }); }
  flow.querySelector("#radarPrev").addEventListener("click", () => go(Math.round(viewport.scrollLeft / Math.max(1, viewport.clientWidth)) - 1));
  flow.querySelector("#radarNext").addEventListener("click", () => go(Math.round(viewport.scrollLeft / Math.max(1, viewport.clientWidth)) + 1));
  dots.forEach((dot, index) => dot.addEventListener("click", () => go(index)));
  viewport.addEventListener("scroll", () => {
    const index = Math.round(viewport.scrollLeft / Math.max(1, viewport.clientWidth));
    dots.forEach((dot, i) => dot.setAttribute("aria-current", String(i === index)));
    flow.querySelector("#radarPrev").disabled = index === 0;
    flow.querySelector("#radarNext").disabled = index === 1;
  }, { passive: true });
  dots[0].setAttribute("aria-current", "true");
  flow.querySelector("#radarPrev").disabled = true;
  const observer = new MutationObserver(() => { if (status.textContent.includes("已選定")) go(1); });
  observer.observe(status, { childList: true, characterData: true, subtree: true });
})();
