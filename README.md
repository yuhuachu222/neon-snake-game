# NEON SNAKE — 霓虹貪食蛇

一款零依賴、可直接遊玩的現代霓虹風貪食蛇網頁遊戲。使用原生 HTML5 Canvas、CSS 與 JavaScript 打造，支援桌機鍵盤與手機觸控，深色科技風格介面，開箱即玩。

[![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=flat-square&logo=html5&logoColor=white)](https://developer.mozilla.org/zh-TW/docs/Web/HTML)
[![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=flat-square&logo=css3&logoColor=white)](https://developer.mozilla.org/zh-TW/docs/Web/CSS)
[![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat-square&logo=javascript&logoColor=black)](https://developer.mozilla.org/zh-TW/docs/Web/JavaScript)
[![Zero Dependencies](https://img.shields.io/badge/dependencies-0-5ff5ea?style=flat-square)](package.json)
[![License: MIT](https://img.shields.io/badge/license-MIT-ff4d8d?style=flat-square)](LICENSE)

## 線上試玩

**https://yuhuachu222.github.io/neon-snake-game/**

也可以下載專案後直接雙擊 `index.html` 開始遊戲，不需要安裝任何套件或建置工具。

## 遊戲畫面

<p align="center">
  <img src="docs/preview-desktop.png" alt="NEON SNAKE 桌面版遊戲畫面" width="860">
</p>

<p align="center">
  <img src="docs/preview-mobile.png" alt="NEON SNAKE 手機版遊戲畫面" width="250">
  &nbsp;&nbsp;&nbsp;
  <img src="docs/gameover-mobile.png" alt="NEON SNAKE 手機版 Game Over 畫面" width="250">
</p>

<p align="center">
  <img src="docs/gameover-desktop.png" alt="NEON SNAKE 桌面版 Game Over 畫面" width="860">
</p>

## 功能特色

- **完整遊戲流程**：開始遊戲、暫停／繼續、重新開始，以及遊戲結束後的「再玩一次」。
- **直覺操作**：桌機支援方向鍵與 WASD；手機、平板顯示大型觸控方向鍵；所有功能也都有螢幕按鈕。
- **禁止直接反向**：不能直接 180° 迴轉，但採用輸入佇列，快速連按兩次轉向也能精準做出「上 → 左」的轉彎。
- **吃到食物即成長**：每顆能量核心 +10 分，蛇身變長，食物永遠不會生成在蛇身上。
- **漸進加速**：每吃 2 顆食物提升 1 級，移動間隔由 160ms 逐步縮短至 70ms（速度倍率最高 2.29×），最高 LV.10。
- **碰撞判定**：撞到四面牆壁或自己的身體立即結束；移入尾巴正要離開的格子則允許通過。
- **分數與紀錄**：即時顯示目前分數、最高紀錄、等級、速度倍率、蛇身長度與已吃食物數；最高分自動存在瀏覽器 `localStorage`。
- **Game Over 畫面**：顯示最終分數、最高紀錄與新紀錄徽章；填滿整個棋盤時還有隱藏的「YOU WIN」完美通關畫面。
- **霓虹視覺效果**：Canvas 繪製的發光蛇身、脈動食物、網格、粒子爆炸、+10 浮動分數、畫面震動、撞擊閃光與暫停／結束遮罩。
- **合成音效**：以 Web Audio API 即時合成，無需任何音訊檔案，可一鍵靜音（M 鍵）並記住偏好。
- **桌機與行動裝置兼容**：響應式版面、高解析度（HiDPI）Canvas、觸控操作、`prefers-reduced-motion` 減少動態效果，以及分頁切換時自動暫停。
- **零依賴、免建置**：純靜態檔案，任何靜態主機都能部署；內附一鍵 GitHub Pages 部署流程。

## 操作方式

| 操作 | 桌機鍵盤 | 手機／平板 |
| --- | --- | --- |
| 移動方向 | `↑` `↓` `←` `→` 或 `W` `A` `S` `D` | 螢幕上的方向鍵按鈕（支援觸控） |
| 開始遊戲 | `Space`、`Enter`，或點擊「開始遊戲」 | 點擊「開始遊戲」或方向鍵 |
| 暫停／繼續 | `Space`、`P`、`Esc`，或點擊「暫停／繼續」 | 點擊「暫停／繼續」按鈕 |
| 重新開始 | `R`，或點擊「重新開始」 | 點擊「重新開始」按鈕 |
| 遊戲結束後再玩一次 | `Enter`、`R`，或點擊「再玩一次」 | 點擊「再玩一次」按鈕 |
| 音效開關 | `M`，或點擊右上角喇叭圖示 | 點擊右上角喇叭圖示 |

> 直接按下方向鍵即可從待機狀態出發；暫停時方向鍵不會移動蛇身。切換分頁或視窗失焦時遊戲會自動暫停。

## 遊戲規則與速度等級

- 棋盤大小為 **21 × 21** 格，蛇初始長度為 3 格、朝右前進。
- 每吃一顆食物 **+10 分**、蛇身 +1 格，並在空格中隨機生成下一顆食物。
- 撞到牆壁或自己的身體即 **Game Over**；蛇頭移入本回合尾巴離開的格子是合法的。
- 每吃 2 顆食物提升 1 級，等級上限為 **LV.10**；填滿所有 441 格即完美通關。
- 移動速度由等級決定（每次移動間隔越短越快）：

| 等級 | 已吃食物數 | 移動間隔 | 速度倍率 |
| --- | --- | --- | --- |
| LV.01 | 0 – 1 | 160 ms | 1.00× |
| LV.02 | 2 – 3 | 150 ms | 1.07× |
| LV.03 | 4 – 5 | 140 ms | 1.14× |
| LV.04 | 6 – 7 | 130 ms | 1.23× |
| LV.05 | 8 – 9 | 120 ms | 1.33× |
| LV.06 | 10 – 11 | 110 ms | 1.45× |
| LV.07 | 12 – 13 | 100 ms | 1.60× |
| LV.08 | 14 – 15 | 90 ms | 1.78× |
| LV.09 | 16 – 17 | 80 ms | 2.00× |
| LV.10 | 18 以上 | 70 ms | 2.29× |

最高紀錄與音效偏好分別儲存在瀏覽器的 `neon-snake.best.v1` 與 `neon-snake.sound.v1` 鍵值中；若瀏覽器停用 `localStorage`，遊戲仍可正常遊玩，只是不會保留紀錄。

## 快速開始

### 方法一：直接開啟（最快）

下載或 clone 本專案後，直接用瀏覽器開啟 `index.html` 即可遊玩，不需要伺服器或網路連線。

### 方法二：使用內建本機伺服器

需要 Node.js 18 以上（不需要 `npm install`，本專案沒有任何外部套件）：

```bash
npm start
```

接著開啟 <http://localhost:5173>。可用 `PORT` 環境變數指定其他連接埠：

```bash
PORT=8080 npm start
```

## 部署到 GitHub Pages

專案已包含 [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml)。首次使用時，請在 GitHub 儲存庫的 **Settings → Pages → Build and deployment** 將 Source 設為 **GitHub Actions**；完成後，每次推送到 `main` 分支都會自動重新部署，也可以在 Actions 頁面手動執行 `Deploy to GitHub Pages`。

網站網址格式為：`https://<你的 GitHub 帳號>.github.io/neon-snake-game/`

也可以把這個資料夾直接部署到 GitHub Pages（分支 `main` / 根目錄）、Netlify、Vercel、Cloudflare Pages 或任何靜態檔案伺服器，不需要建置步驟。

## 專案結構

```text
neon-snake-game/
├── .github/
│   └── workflows/
│       └── deploy-pages.yml   # GitHub Pages 自動部署流程
├── .gitignore
├── .nojekyll                  # 告訴 GitHub Pages 不要用 Jekyll 處理
├── LICENSE                    # MIT 授權
├── README.md
├── favicon.svg                # 霓虹蛇 favicon
├── index.html                 # 遊戲頁面、HUD、控制面板與圖示
├── css/
│   └── style.css              # 深色霓虹主題、響應式版面與動畫
├── js/
│   ├── engine.js              # 純遊戲邏輯（可在瀏覽器與 Node.js 執行）
│   └── app.js                 # Canvas 渲染、輸入、音效、UI 同步與主迴圈
├── scripts/
│   └── serve.mjs              # 零依賴靜態伺服器
├── tests/
│   └── engine.test.cjs        # Node.js 內建測試框架的單元測試
└── docs/                      # README 用的遊戲截圖
```

### 架構簡介

- **`js/engine.js`**：與 DOM 完全脫鉤的 `SnakeGame` 類別，使用 UMD 風格同時支援 `window.SnakeEngine` 與 Node.js `require`。它負責蛇的移動、方向佇列驗證、食物生成、碰撞、計分、等級與速度計算、勝利判定與最高分紀錄視窗，並可注入隨機函式以便測試。
- **`js/app.js`**：負責 Canvas 渲染（HiDPI 自適應、霓虹光暈、粒子與分數彈出效果）、Web Audio 合成音效、鍵盤／滑鼠／觸控輸入、`requestAnimationFrame` 固定時間步長主迴圈，以及所有按鈕與 HUD 狀態同步。
- **`tests/engine.test.cjs`**：以 `node:test` 與 `node:assert/strict` 驗證核心規則。

### 測試

```bash
npm test
```

共 15 項單元測試，涵蓋：初始狀態、開始與自動前進、吃食物成長與加分、反向與重複方向拒絕、方向佇列、四面牆碰撞、自撞、移入尾巴空格、24 顆食物的完整加速曲線（到 LV.10／70ms）、暫停與繼續、重新開始保留最高分、平紀錄不觸發新紀錄、不同隨機值下的食物生成、填滿棋盤獲勝，以及方向向量一致性。

## 技術細節

- **渲染**：HTML5 Canvas 2D，依 `devicePixelRatio`（上限 2.5）調整解析度，並以 `ResizeObserver` 保持正方形棋盤。
- **主迴圈**：`requestAnimationFrame` 搭配累加器（fixed timestep），每次移動嚴格按照當前等級間隔；吃到食物後重置累加器，操作更跟手。
- **無外部資源**：不引用任何 CDN、字型或圖片，所有圖示皆為內嵌 SVG，favicon 為本地 SVG，離線也能完整運作。
- **無障礙**：語意化按鈕、`aria-label`、`aria-pressed`、`aria-hidden`、`inert` 遮罩管理、鍵盤操作，以及 `prefers-reduced-motion` 降低動畫。
- **相容性**：現代 Chrome、Edge、Firefox、Safari（桌機與行動版）。

## 授權

本專案採用 [MIT License](LICENSE) 授權，歡迎自由使用、修改與分享。

---

Made with ♥ by [yuhuachu222](https://github.com/yuhuachu222)
