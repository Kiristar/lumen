# Lumen 流光歌詞

在特斯拉車機瀏覽器上，即時顯示你 Spotify 正在播放的歌詞。支援純靜態 `index.html` 部署，並可搭配免費的 Cloudflare Worker 多來源歌詞代理使用。

## 功能

- **即時同步播放進度**：本地時鐘插值、約每 3 秒校正一次，並內建 **iOS 鎖屏防短暫閃退機制**（區分 HTTP `202`／`204`、自動以 `/me/player` 二次驗證，遇到短暫空窗維持 15 秒寬限期並加速重試，避免行車中畫面頻繁退回待機時鐘）
- **多來源歌詞代理 + LRCLIB 備援**：
  - 內建零執行期相依的 Cloudflare Worker 代理（位於 [`worker/`](./worker/)），優先查詢 **Musixmatch 官方 Pro API**（選填，支援 Spotify `ISRC` 精準查詢）及並行查詢 **網易雲音樂／QQ 音樂**（含繁簡正規化、中英文藝人別名對照、翻唱與伴奏過濾、外語自動合併雙語翻譯行）
  - 代理查無、未設定或離線時，自動切換至 **LRCLIB**（已強化歌名／歌手／時長嚴格比對，避免抓錯歌詞）
  - 畫面左下角顯示實際歌詞來源，並可在「設定」面板隨時一鍵「重抓此曲歌詞」
- **流光視覺體驗**：逐字填色卡拉 OK 效果（支援 Enhanced LRC 逐字時間軸）、依專輯封面取色的流動極光背景、間奏呼吸點點、雙語翻譯行、簡體歌詞自動轉繁體（臺灣用字）
- **車上友善操作**：點任一句歌詞直接跳到該位置、播放／暫停／上下首、歌詞時間 ±0.2 秒微調、手機掃 QR Code 登入免打字、經典／沉浸版面、深色／淺色主題、四種字級、效能不足自動切換流暢模式

---

## 部署步驟

### 1. 部署 Cloudflare Worker 歌詞代理（選填，推薦）

免費方案每日提供 10 萬次請求，無需綁定信用卡。

```bash
cd worker
npm install
npx wrangler login
npx wrangler deploy
```

部署完成後會取得網址，例如 `https://lumen-lyrics-proxy.<你的子網域>.workers.dev`，可在瀏覽器驗證：
- 健康檢查：`https://<你的-worker網址>/health`
- 查歌測試：`https://<你的-worker網址>/lyrics?track=晴天&artist=Jay%20Chou&duration=269`

#### 安全性與進階選項（在 `worker/` 目錄設定）

- **限制允許來源（推薦）**：修改 [`worker/wrangler.toml`](./worker/wrangler.toml) 的 `ALLOWED_ORIGINS` 為你的 GitHub Pages 網域（如 `"https://<你的帳號>.github.io"`），再執行 `npx wrangler deploy`。
- **存取金鑰（選填）**：執行 `npx wrangler secret put ACCESS_KEY` 設定自訂金鑰。
  > **安全提醒**：若 repo 為 **Public**，**切勿**將 `ACCESS_KEY` 寫入 `index.html` 的 `DEFAULT_LYRICS_KEY`。請保持空字串，於車機瀏覽器打開 Lumen 後至 **設定 → 歌詞代理 → 存取金鑰** 輸入一次，金鑰只會保存在車機本機 `localStorage`。
- **Musixmatch 官方 Pro API（選填）**：若擁有官方 API Key，執行 `npx wrangler secret put MUSIXMATCH_API_KEY` 即可自動啟用 `ISRC` 精準查詢。

### 2. 部署前端 `index.html` 到 GitHub Pages

1. 在 `index.html` 頂端設定區（約第 405–409 行）可預先填入：
   - `DEFAULT_CLIENT_ID`：你的 Spotify App Client ID（公開 OAuth PKCE 識別碼，可安心放前端）
   - `DEFAULT_LYRICS_PROXY`：步驟一取得的 Worker 網址（留空亦可於車機設定面板輸入）
   - `DEFAULT_LYRICS_KEY`：公開 repo 請保持 `''`
2. 將專案推上 GitHub **Public** repository（例如 `lumen`）
3. 到 **Settings → Pages**，Source 選 **Deploy from a branch**，Branch 選 `main`、資料夾選 `/ (root)`，按 Save
4. 約一分鐘後，網址會是 `https://<你的帳號>.github.io/lumen/`

### 3. 建立 Spotify App

1. 到 <https://developer.spotify.com/dashboard> 按 **Create app**（App 擁有者需要 Spotify Premium）
2. **Redirect URI** 填 `https://<你的帳號>.github.io/lumen/`，必須一字不差，**包含結尾的斜線**
3. **Which API/SDKs** 勾選 **Web API**，然後儲存
4. 在 App 的 Settings 頁面複製 **Client ID**

### 4. 在車上使用

1. 用特斯拉的瀏覽器打開你的網址
2. 用手機掃描畫面上的 QR Code 完成 Spotify 登入，車上畫面會自動接上
3. 點畫面空白處 → **設定**，可測試歌詞代理連線或調整版面、字級與時間微調

---

## 小技巧與行車建議

- **叫出控制列**：點畫面空白處
- **歌詞太快或太慢**：控制列左邊的 − / +，每次 0.2 秒，會記住設定
- **遇到歌詞不理想**：點 **設定 → 重抓此曲歌詞** 可略過快取重新搜尋
- **避免 iPhone 鎖屏背景休眠**：
  - 若車機本身有連網，建議改用**特斯拉內建 Spotify App** 播歌、iPhone 只當 Spotify Connect 遙控器，同步最穩定
  - 若使用 iPhone 藍牙息屏播歌，請關閉「低耗電模式」、開啟 Spotify 的「背景 App 重新整理」，並確認未開啟 Spotify「私人聆聽模式」
- **用另一個 Spotify 帳號登入**：到 App 的 User Management 加入該帳號的 Email（開發模式最多 5 人）
- **先看效果**：網址後面加上 `#demo`

## 運作方式與隱私

- 全部授權在瀏覽器執行。Spotify 授權用 PKCE，token 與選填的代理金鑰只存在車上瀏覽器的 `localStorage`
- 手機配對透過 ntfy.sh 中繼；內容用 QR Code 裡的金鑰做 AES-GCM 加密，金鑰從未送到伺服器
- 歌詞代理只接收曲目基本資訊（歌名、歌手、專輯、時長、ISRC）進行查詢與快取，不接觸任何個人 Spotify token

## 執行自動化測試

```bash
# Worker 匹配、雙語 LRC 合併與鑑權測試
cd worker && npm test

# 前端 LRCLIB 計分修復、代理備援與防閃退狀態機測試
node --test test/frontend.test.mjs
```

## 已知限制

- 不是每首歌都有同步歌詞，冷門歌曲覆蓋率較低
- 個別歌曲同步時間可能有誤差，用時間微調校正即可
- Spotify 開發模式需要 App 擁有者持續訂閱 Premium
- 行車時請以安全為先；車機瀏覽器在行駛中的可用性依特斯拉軟體版本而定
