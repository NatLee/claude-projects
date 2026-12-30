# 每日小專案 — AI 協作者速查（先讀我，省 token）

純靜態「每日互動敘事」網站：每天一個子頁面，首頁是一座 3D 的魔法書庫（`index.html`），平面版書牆在 `wall.html`。完整規範在 `PROMPT.md`，本檔是壓縮版入口——**先跑指令、按需讀檔，不要整包掃**。

## 每日流程

```
node tools/brief.js        # 偵察一次到位：近14天六軸、今天禁止用、今天的長相、有哪些元件、已用 emoji/LS 前綴、保養對象
node tools/brief.js --has 瀝青 黏度               # 想好題目後查一次：這件事做過沒有？做過就換題，或去把那一頁做得更好
node tools/kit.js --list 名字…                   # 要用的元件怎麼寫（不接名字＝全部）
node tools/new-page.js --slug 專案名 --ls 前綴. --use "元件…"   # 鷹架：元件庫、不變量、長相起點一次接好
node tools/add.js --title … --emoji … --dir … --category … --desc … \
     --genre … --domain … --container … --verb … --era … --region …   # 掛上首頁（撞車硬擋；自動補保養名冊、登記元件、跑健檢。勿手改 data.js）
node tools/check.js        # 交付門檻：全過才算完成（pre-commit 也會跑，約 1 秒）
```

- 只在需要時讀單一檔案的特定段落（grep/sed），不要通讀舊頁面。
- 舊頁保養：brief.js 會指名今日對象；只讀那一個資料夾。

## 元件庫（2026-12-26 起，全站 296 頁都接上了）

共用的東西在 `assets/kit/`，頁面 `<head>` 放一行就有：

```html
<script src="../../../assets/kit/kit.js" data-use="hold range stage"></script>
```

- **不要在頁面裡重寫元件庫已經有的東西**（rAF 迴圈、進場、滑桿、按鈕、面板、存檔、減少動態偵測…）。要做什麼用哪個：`tools/snippets.md`。
- **check.js 會擋手寫**：2026-12-26 起的作品，自己做滑桿、圖例、左右並排、彈窗、拖曳、動畫迴圈、畫布解析度、聲音、複製等，健檢不給過（`tools/手寫.js`）。它只抓得到常見寫法，其餘（大數字、紙卡、量條…）要自己對照。真的不合用：在 HTML 寫 `<!-- 手寫 元件名：理由 -->`。每頁的 說明.md 要有一節「元件對照」。
- 同一種東西第三次要手寫時就抽成元件：丟一個檔進 `assets/kit/`、檔頭寫說明區塊、跑 `node tools/kit.js`。步驟在 snippets.md 最後一段。
- 元件只能加功能，不能改既有行為；動了元件必跑 `node tools/kit.js` 和 `node tools/check.js`。改了任何一頁也會讓用量統計過期：提交時 pre-commit 會自動重算，手動跑 check.js 若說 registry 不是最新的，跑一次 `node tools/kit.js` 就好。
- `kit.html`（元件館）看得到每個元件的示範、用了幾次、用在哪幾頁。`registry.js`、`covers.js`、`kit.js` 裡的 `<parts>`、`404.html` 裡的 `<moved>` 都是產生的，別手改。

**長相**：頁面只給三個顏色，其餘自動推導；再選一種材質和一種第一屏版面。

```css
:root{ --pk-bg:#…; --pk-ink:#…; --pk-accent:#…; }   /* 內文對比至少 4.5；要寫成 #rrggbb，封面和健檢都讀這裡 */
```

| 開關 | 可選 | 規則 |
|---|---|---|
| 底色色系 | 紅／橘／土黃／黃／綠／青／藍／紫／粉／米白／灰白 | 4 天內不重複；近 7 件深色底最多 2 件 |
| 材質 `<html data-skin>` | （空）／print／poster／card／lab／night／screen／scroll／toy | 2 天 |
| 第一屏 `pk-hero is-…` | corner／center／mast／split／tate／full／tool | 2 天 |

顏色要從故事來（那個年代的紙、那個地方的光、那樣東西本身），不要每次都用深色底配金色字。第一屏一定要有主視覺：一個東西、一個大字、一個數字，不要只有字浮在空底上。

## 跟魔法書庫互動（選用，故事需要才做）

作品在書庫裡是用 iframe 翻開的。`data-use` 加 `library` 就能跟書庫說話，寫法看 `node tools/kit.js --list library`：讀進度（讀過幾本、亮幾盞燈、是不是第一次讀）、在窗台留一件紀念品、合上書時施法或留一句話。書在架上的樣子寫在 `<html data-book="glow|shiver" data-whisper="拿起來時的低語">`，會由 kit.js 寫進 covers.js。

- **單獨打開也要是完整的作品**：不在書庫裡時這些呼叫都沒作用，不能拿來當過關條件。
- 紀念品每本書一件，要是這個故事裡讀者親手得到的東西；不要每頁都送，送多了就不稀奇。
- 書庫裡的書用一池模型輪流借（`take()`／`free()`）：拿在手上 `held`、在飛 `swarm`、丟出去 `airborne`、回架上 `homing`。新的魔法要一起加進 `warm()`，不然第一次出現會頓一下。夜班的規則在 `assets/library-night.js`。
- 要新的法術：在 `assets/library.js` 的 `SPELL` 加一個函式，再把名字補進 `assets/kit/library.js` 的說明。

## 防重複：題材軸（2026-09-09 起，硬規則）

盤點 206 件後確認：類別／emoji／LS 前綴從來沒撞過，真正在重複的是沒人記錄的四件事——
**體裁**（近 40 件 37 件是「歷史揭曉」）、**標題**（「你／牠／請／那」開頭 13%→58%；中位長度 5→8 字；
近 40 件標題 324 字裡 145 字次來自同 27 個字）、**年代與地理**（58% 在 1900 年前、歐美佔九成）、
**主互動**（點擊揭曉 100%）。

每件作品在 `tools/題材檔案.json` 申報六軸，`brief.js` 每天算出禁用值，`add.js` 撞到就擋：

| 軸 | 規則 | 可選值 |
|---|---|---|
| 體裁 genre | 近 7 件同一種最多 3 件 | 歷史揭曉／科學機制／能用的工具／遊戲玩具／當代觀察／動手實驗 |
| 題材領域 domain | 7 天 | 物理化學／生物醫學／心理認知／語言文字／工程建築／藝術設計／社會制度／數學資訊／飲食日常／運動遊戲 |
| 敘事容器 container | 5 天 | 捲動敘事／分章旅程／假介面／假文件／逐步揭曉／實驗台／可玩故事／沉浸全螢幕／前後對照／倒數解謎 |
| 主互動 verb | 4 天 | 點擊揭曉／拖曳／滑桿／輸入文字／按住／選分支／繪製／聆聽／餵自己的資料／計時反應 |
| 年代 era | 3 天 | 古代／1500s／1600s／1700s／1800s／1900前半／1900後半／2000後／當代／無年代 |
| 地理 region | 3 天 | 歐洲／美國／日本／華語圈／其他地區／全球／無 |

窗口算的是**最近 N 個發布日**，不是日曆天（本站不是每天都發，用日曆天一放假就整個清空）。

**標題另外三管**（全部從標題推導，不用申報，但一樣會擋）：

1. **句型** 5 天內不重複：你…／牠它…／我…／疑問／祈使／指示詞／數字／否定／引語／完整句／主謂句／純名詞
2. **長度帶** 不得與上一件同帶（短 ≤6 字／中 7–10／長 ≥11）；近 9 件某一帶掛零，今天就必須補那一帶
3. **用字重疊** 與近 10 件任一標題的實詞重疊 ≥50% 就擋、≥34% 提醒
   （虛詞不算。「RAG 實驗室」↔「指令注入實驗室」重疊 100%，這種同家族命名句型軸抓不到）

- **先跑 `node tools/brief.js` 看「★ 今天禁止用」再構思**，不要想完故事才發現被擋。
- **同一個故事不做第二次**：2026-12-26 下架了 14 頁，都是相隔幾週到幾個月、換個標題又講了一遍的同一件事（瀝青滴落做了三次、咖啡因半衰期做了三次）。題目想好就先 `--has` 查關鍵字，人名、地名、實驗名都查。
- 口頭禪：brief.js 每天點名近 12 件裡最氾濫的幾個詞（「只是」「沒有人」「答案」「你以為」「親手」…），
  當天盡量一次都別用；單頁命中超過 8 個或同一詞出現 4 次以上，check.js 會警告。
- 真的有理由撞車：`--允許撞車`，並在 說明.md 交代原因。

## 硬底線（違反即失敗）

- 全站 `file://` 雙擊可開：禁 `type="module"`、禁 fetch 本機檔；外部資源只准 cdnjs。
- 無後端無資料庫；存資料只用 localStorage，key 前綴全站唯一，寫成同檔字面常數 `const LS='xxx.'`。
- 新作品：`projects/YYYY-MM/YYYY-MM-DD-專案名/{index.html, 說明.md}`＋`assets/data.js` 最上方一筆。**首頁清單唯一來源是 data.js**。
- footer 禁語：「說明.md」「只存在你的瀏覽器」「不會上傳」「全程離線」「離線可用」「瀏覽器裡算完」。
- 敘事鐵則：禁「標題→demo→三張卡→結語」罐頭；第一屏鉤子、互動＝高潮、結尾回馬槍；敘事容器與最近幾天不同。

## 檔案地圖（誰能動）

| 路徑 | 說明 |
|---|---|
| `assets/data.js` | ★ 作品清單（PROJECTS 陣列，新→舊），用 add.js 掛上 |
| `assets/kit/` | ★ 元件庫：`kit.js`＋`kit.css` 是核心，其餘一個元件一個檔 |
| `wall.html`、`assets/app.js`、`assets/style.css` | 平面版書牆：開不了 3D 或使用者選平面時看這頁；平常不動 |
| `index.html`、`assets/library.js`、`assets/library-fx.js`、`assets/library-night.js` | ★ 首頁＝魔法書庫（3D；`library.html` 只是舊網址轉址）（three.js 0.160＋cannon.js 0.6.2，都走 cdnjs）。`library-fx.js` 是渲染層（程序材質、HDR 泛光／環境遮蔽／景深、粒子、法陣等著色器），`library.js` 是遊戲（物理、拿書、點燈）。網址加 `#test` 會露出 `window.LIB`，可以用 `LIB.run(秒)`、`LIB.draw()` 逐格測。場景用較低解析度畫、再用時間累積（TAA）放大到螢幕解析度；書背、封面、招牌的字由 `FX.detail()` 以原生解析度補回，新增有字的東西要登記，不然降畫質時會糊。畫質分四級（`TIER` 是各級總像素上限），自動模式由 `judge()` 升降、使用者在「設定」可手動調；加新特效要登記進 `has`／`on()`，並放進 `warm()` 預先編譯，不然第一次出現會卡一下。書目與封面讀 data.js／covers.js，新作自動上架；平常不動。書是用 iframe 打開的，`kit.js` 的 `home()` 會認 `window.name === 'library'` |
| `kit.html` | 元件館：示範、用量、用在哪 |
| `assets/covers.js`、`assets/kit/registry.js` | 由 `tools/kit.js` 產生 |
| `404.html` | 截斷網址回首頁；下架的舊頁自動轉到留下來的那一頁（清單在 `tools/下架.json`） |
| `tools/check.js` | 全站健檢（也是 pre-commit hook） |
| `tools/brief.js`、`tools/new-page.js`、`tools/add.js` | 偵察／鷹架／掛首頁 |
| `tools/手寫.js` | 找出哪些頁手寫了元件庫已有的東西；check.js 用它擋新作 |
| `tools/dup.js` | 找下一個該抽成元件的：哪幾段程式在三頁以上各自手寫 |
| `tools/題材軸.js`、`tools/長相.js` | ★ 防重複的共用定義：六軸、底色／材質／版面 |
| `tools/題材檔案.json` | 每件作品的六軸申報；add.js 自動寫入 |
| `tools/題材回填.js` | 從舊頁推導六軸（`--write` 才寫檔；`by:"人工"` 的列不會被蓋） |
| `tools/snippets.md` | 元件速查：要做什麼用哪個、怎麼新增元件 |
| `tools/保養名冊.json` | 保養輪替；add.js 自動補新作 |
| `tools/maintain.js` | git gc（只給使用者本機跑） |

## 渲染地雷（歷史事故，別再踩）

1. SVG 漸層描邊：`gradientUnits="userSpaceOnUse"`＋實座標，否則水平/垂直線整條消失。
2. **CSS transform 旋轉 SVG 子元素必設 `transform-box`＋`transform-origin`**（否則繞 (0,0) 飛出去；fill-box 百分比會隨 bbox 漂，軸心用 view-box 座標釘死）。
3. 旋轉/位移可能超出 viewBox：記得 `svg{overflow:visible}` 或縮小角度。
4. canvas：要有 CSS 尺寸；其餘交給 `PK.stage`（dpr、改尺寸、離屏暫停都處理好了）。
5. dasharray 重播：用 `PK.replayDash`（none→隱藏→reflow→rAF）。
6. drop-shadow 掛 `<g>` 不掛零面積路徑；畫線動畫依實際繪製方向。
7. 物理小遊戲：低重力+高初速會飛出畫面——封閉場景要有天花板/邊界。
8. 隱藏面板中的 canvas 尺寸為 0：`PK.stage` 會自己等；自己量尺寸的 layout 函式要先檢查 `rect.width<80 → return`。
9. 網格／flex 裡的 canvas 或長下拉選單會把欄撐破手機：該欄加 `min-width:0`。

## 環境怪癖（git）

- 有些掛載環境不能刪檔，git 會殘留 `.git/index.lock` 擋下次操作。先確認沒有 git 在跑，能刪就刪；刪不掉就 `mv` 到 `.git/_quarantine/`。
- `git add` 用明確路徑，勿 `-A`；一專案一 commit，訊息「新增子頁面：YYYY-MM-DD 專案名（類別）」；只 commit 不 push。

## 首頁與平面版書牆備忘（要動時才讀）

- 封面不用圖檔：`PK.cover` 拿每頁自己的三個顏色、材質、第一屏版面長出來（資料在 `covers.js`）。新作掛上後自動有封面。
- 「想做什麼？」七種玩法由六軸推導（`tools/kit.js` 的 `modeOf`）。
- 搜尋、篩選、隨機抽、書牆／清單切換、每日產量圖都由 `data.js` 自動生成。首頁自己的存檔前綴是 `index.`。
