# 每日小專案 📦

一個**純靜態網站**：每天多一個互動子頁面，可以翻、可以玩、可以拿自己試。
主題分六類：網路趣聞・冷知識、奇聞軼事、科學趣聞、學習新知、生活痛點小工具、創意・娛樂。

## 瀏覽

- **線上版**：<https://natlee.github.io/claude-projects/>（由 `main` 分支自動部署；本地 commit 後要等使用者 push 才會更新）
- **本地**：直接用瀏覽器打開 **[index.html](./index.html)**。不需要架伺服器，雙擊即可。

首頁是一座 3D 的魔法書庫：走過去、把書拿下來讀，每面牆讀一本就點亮一盞燈；想玩的話有「夜班」，把逃走的書在天亮前送回牆上。平面版書牆（`wall.html`）可以搜尋、依「想做什麼」或主題挑、隨機抽一本，也看得到哪一天做了什麼。
共用元件的示範、用了幾次、用在哪幾頁，看 **[kit.html](./kit.html)**（元件館）。

## 結構

```
index.html                    首頁：3D 魔法書庫
wall.html                     平面版書牆
kit.html                      元件館：示範與使用統計
404.html / .nojekyll          GitHub Pages 部署硬化；下架的舊頁會自動轉到留下來的那一頁
assets/
  ├─ data.js                  ★ 作品清單 PROJECTS —— 唯一的清單來源
  ├─ kit/                     ★ 元件庫：kit.js＋kit.css 是核心，其餘一個元件一個檔
  ├─ covers.js                每頁的封面資料（產生的）
  └─ app.js、style.css        首頁自己的邏輯與樣式
tools/
  ├─ brief.js                 每日簡報：今天要避開什麼、有哪些元件可用
  ├─ kit.js                   元件庫登記與統計
  ├─ new-page.js              新頁鷹架
  ├─ add.js                   掛上首頁
  ├─ check.js                 全站健檢（品質閘門）
  ├─ dup.js                   找下一個該抽成元件的重複寫法
  ├─ 題材軸.js、長相.js        防重複的規則
  ├─ 下架.json                合併掉的舊頁 → 留下來的那一頁
  ├─ 保養名冊.json             每頁的保養輪替記錄
  ├─ snippets.md              元件速查
  ├─ hooks/                   pre-commit 健檢（安裝：node tools/hooks/install.js）
  └─ maintain.js              倉庫保養（清 .git 垃圾＋gc），使用者本機執行
PROMPT.md                     每日產出流程與規範
projects/
  └─ YYYY-MM/YYYY-MM-DD-專案名/
       ├─ index.html          子頁面入口
       └─ 說明.md             這是什麼、怎麼玩、資料來源與方法論
```

## 元件庫

每個頁面在 `<head>` 放一行，點名要用的元件，其餘自動載入：

```html
<script src="../../../assets/kit/kit.js" data-use="hold range stage"></script>
```

頁面只決定三個顏色、一種材質、一種第一屏版面，灰階、線條、面板、按鈕全部自動推導。所以零件是同一套，長相每頁不同。

**加一個新元件**：在 `assets/kit/` 丟一個 `名字.js` 或 `名字.css`，檔頭寫好說明區塊，跑 `node tools/kit.js`。不必改任何既有頁面，元件館會自動出現它的示範和使用統計。

載入方式是一般的 `<script src>`，刻意不用 ES module 或 `fetch`：那兩者在 `file://` 下會被 CORS 擋掉，雙擊就打不開了。

## 健檢

```
node tools/check.js
```

一次驗證（約 1 秒）：清單欄位與日期、`dir` 與實體資料夾雙向對帳、全站每一段 JS 的語法、`file://` 會壞掉的寫法、本機資源參照（存在＋大小寫）、localStorage 前綴與跨專案撞名、元件庫有沒有接上與登記是否最新、內文對比、頁尾規範、跨作品重複；報表尾端附近 14 天題材與保養輪替狀態。

## 規則

- 純靜態、無後端、無資料庫；需要儲存時一律用 localStorage，key 加該專案專屬前綴
- 除 cdnjs 外不依賴任何外部資源
- 每頁都有回首頁連結，支援鍵盤操作與 `prefers-reduced-motion`
- 涉及事實與數據一律查證，來源寫在該頁的 `說明.md`
- 同一個故事只做一次：動手前先 `node tools/brief.js --has 關鍵字`

## 新增一頁

```
node tools/brief.js                                                  # 今天要避開什麼
node tools/new-page.js --slug 專案名 --ls 前綴. --use "hold stage"    # 建好資料夾與骨架
node tools/add.js --title "…" --emoji "…" --dir "projects/…" --category "…" --desc "…" …   # 掛上首頁並跑健檢
```

封面、統計、分類與元件用量都會自動更新，`index.html` 不需要動。詳細規範見 [PROMPT.md](./PROMPT.md)。
