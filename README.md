# 安心睡眠日誌公開測試版

這是以 **HTML + 原生 JavaScript** 撰寫的 Vercel 網頁原型，GitHub 用來保存程式碼，Vercel 發布 HTTPS 網頁並執行 `api/` 內的 JavaScript API，Supabase 提供登入和資料庫。此版含 Vercel AI API 代理與限時 QR 分享；請不要用 GitHub Pages 部署，因它不會執行 `api/` 函式。沒有 TypeScript/TSX，也不需要 `@supabase/ssr`。

原始聲音不會傳入網頁或 Supabase：ESP32 韌體必須在裝置內完成分類，之後只用 BLE 傳事件摘要。此版本尚未包含 ESP32 韌體或已訓練的聲音分類模型。

## 部署到 Vercel

1. 將本資料夾內所有檔案（含 `api` 和 `supabase`）放在 GitHub repository 根目錄。
2. 在 Vercel 選 **Add New → Project**，匯入這個 GitHub repository；若網站檔案在子資料夾，將 Root Directory 設為該資料夾。
3. 在 Vercel Project → Settings → Environment Variables 設定：
   - `SUPABASE_URL`：Supabase Project URL
   - `SUPABASE_PUBLISHABLE_KEY`：Supabase Publishable key
   - `SUPABASE_SECRET_KEY`：Supabase Secret key（只放 Vercel，絕不可提交到 GitHub）
   - `OPENAI_API_KEY`：OpenAI API key（只放 Vercel，絕不可提交到 GitHub）
   - `OPENAI_MODEL`：`gpt-6.1-terra`
4. 重新部署。部署完成後，Vercel 網址應以 HTTPS 開頭。`SUPABASE_SECRET_KEY` 和 `OPENAI_API_KEY` 都是高權限秘密，不要貼在聊天或網頁中。

OpenAI API 用量和 ChatGPT 訂閱分開計費。若需要設定付款方式，請請家長或可信任的大人一起確認。

## 設定 Supabase

1. 在 Supabase 建立專案。
2. 開啟 SQL Editor，執行 `supabase/schema.sql`。
3. 在 Project Settings → API 複製 Project URL 和 Publishable key（舊專案可能顯示 anon key）。
4. 把 Project URL 和 Publishable key 設成 Vercel 的 `SUPABASE_URL`、`SUPABASE_PUBLISHABLE_KEY` 環境變數。網站會自動載入公開設定；一般使用者不需建立或設定自己的 Supabase 專案。
5. 把 Secret key 設成 Vercel 的 `SUPABASE_SECRET_KEY` 環境變數，只供伺服器端 API 使用。絕不可把它放入網頁或 GitHub。
6. 使用者只需在這個 app 註冊／登入一次；帳號和資料都存於 app 管理者設定的 Supabase 專案。健康資料表啟用 RLS，使用者只可讀寫自己的資料。
7. 授權輔導室帳號：先讓輔導室用自己的帳號註冊，從 Supabase Auth 使用者清單取得該帳號的 UUID，再由專案管理者在 SQL Editor 執行：

   ```sql
   insert into public.counselor_accounts (user_id, display_name)
   values ('<輔導室帳號 UUID>', '<輔導室顯示名稱>');
   ```

   只有管理者手動加入此表的帳號能讀取 QR 分享。學生帳號不能自行升成輔導室帳號。`data_shares` 和 `counselor_accounts` 不授權瀏覽器直接讀取。

## 外觀客製化

使用者可自行選主題色、桌布或自訂主色。外觀偏好按登入帳號保存在目前瀏覽器，不上傳 Supabase；換裝置時需重新設定。

## QR 分享規則

- 學生選輔導室帳號、資料種類和期間後，才會建立 QR。自由文字備註不匯出；事件資料也不含裝置代碼。
- QR 只含隨機分享碼，不含病歷。分享碼只對指定輔導室 UUID 有效，5 分鐘過期且只能使用一次。
- 掃碼者必須登入；API 驗證 Supabase 使用者並核對輔導室白名單，其他同學無法讀取。
- 分享碼不能取代面對面確認；不要把 QR 圖片轉傳。此為原型，不要放真實病歷或用於醫療決策。

## ESP32 / INMP441 接法

此網頁只接收事件摘要。韌體需在 ESP32 本機處理 INMP441 音訊，分類後立即覆寫／清除音訊緩衝區；不要用 BLE 或網路傳 PCM、WAV 或錄音片段。網站目前沒有確認或實作韌體端刪除動作，因此請先完成韌體並自行驗證暫存音訊確實清除。

NFC NDEF Text 記錄格式：`SLEEP-ESP32:<device-id>`。

- BLE Service UUID: `6b8d0001-8453-4f4b-a6b7-9eaf28a1d4a1`
- Device ID characteristic UUID: `6b8d0002-8453-4f4b-a6b7-9eaf28a1d4a1`（UTF-8 device id）
- Event characteristic UUID: `6b8d0003-8453-4f4b-a6b7-9eaf28a1d4a1`（Notify，9-byte binary event）

事件封包小端序：byte 0 version (=1), byte 1 type (1=snore, 2=cough, 3=wheeze-like), byte 2 confidence percent (0–100), bytes 3–4 duration in 10 ms units, bytes 5–8 Unix timestamp seconds。NFC 用來選裝置，BLE 傳送摘要。

## DFRobot C1001 60GHz 毫米波雷達

C1001 以 UART 接 ESP32；ESP32 韌體需使用 DFRobot_HumanDetection 函式庫讀取睡眠摘要，並在同一 BLE service 新增 Notify characteristic `6b8d0004-8453-4f4b-a6b7-9eaf28a1d4a1`。app 預期該 characteristic 傳 UTF-8 JSON，例如：

```json
{"sleepState":"Light sleep","averageRespiration":16,"movementState":"Still","movementRange":12,"sleepQualityScore":78,"timeOutOfBed":8,"exitCount":1,"turnOverCount":4,"happenedAt":"2026-12-12T15:00:00Z"}
```

每筆 JSON Notify 會作為一筆摘要寫入 `radar_sleep_summaries`。請在 Supabase SQL Editor 執行 `supabase/add-radar-summaries.sql`，以新增個人資料隔離的資料表和 RLS 政策。app 不保存心率，也不接收雷達原始訊號。C1001 文件列出的量測功能是感測器輸出，不代表醫療診斷。

已連線的 ESP32 狀態會顯示於摘要卡；趨勢圖顯示近 7 天平均睡眠分數與呼吸速率。建立 QR 分享前，app 會再次顯示分享對象、資料種類與期限供使用者確認。

## 個人桌布與音樂

外觀設定可選擇預設桌布或從手機上傳圖片，並調整圖片柔化程度以保持文字清楚。圖片只存在該瀏覽器的 IndexedDB，不會上傳 Supabase；清除瀏覽器網站資料會一併移除。

## Android 使用限制

請用支援 Web NFC 和 Web Bluetooth 的 Android Chrome 開啟 HTTPS 網址，並在按鈕操作後允許權限。不同 Android／Chrome 版本對 NFC 和 BLE 的支援可能不同。若要做完整原生 Android app，仍需另外建立原生專案並安裝測試。

AI 對話只會送出你手動輸入的文字到 Vercel 後端，再由後端呼叫 `gpt-6.1-terra`；AI key 不進入瀏覽器，健康資料和聲音事件不會自動附上。OpenAI 官方 API 模型 ID 為 `gpt-6.1-terra`。

## 使用界線

這是測試原型，不提供醫療診斷，也不能作醫療決策。不要輸入真實病歷、姓名或其他識別資料，也不要收錄他人的聲音。若擔心健康狀況，請告訴可信任的大人並詢問醫療人員。



## LM Studio 本地 AI

聊天直接從瀏覽器呼叫 LM Studio 的 OpenAI 相容 API，不經 Vercel AI 代理，也不附加健康記錄。點 app 的「本地 AI 設定」填入伺服器網址與模型 ID；電腦可用 `http://localhost:1234/v1`，手機要填執行 LM Studio 電腦的區域網路 IP 與埠。LM Studio 需載入模型、允許區域網路裝置連線並啟用 CORS；手機與電腦需在同一可信任 Wi-Fi。若有啟用 LM Studio API 驗證，可在本機設定欄填入 token。網址、模型名稱和 token 只保存在目前瀏覽器的本機儲存。
