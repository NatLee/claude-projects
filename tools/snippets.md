# 元件速查：要做什麼 → 用哪個

> 全站 296 頁在 2026-12-26 全部接上元件庫（`assets/kit/`），行為鷹架不再抄片段。
> 這份只回答「我要做 X，該用哪個」。詳細寫法跑 `node tools/kit.js --list 名字…`，
> 會動的示範、每個元件用了幾次、用在哪幾頁，看 `kit.html`（元件館）。

頁面 `<head>` 放一行，用到哪些就點名哪些；核心功能不用點名：

```html
<script src="../../../assets/kit/kit.js" data-use="hold range stage"></script>
```

## 對照表（右邊加粗的要寫進 data-use）

| 要做的事 | 用這個 |
|---|---|
| 每幀更新 | `PK.tick(fn(dt,t))`／`PK.untick(fn)`（dt 是秒；分頁隱藏自動停） |
| 一段時間內從 A 變到 B | `PK.tween(ms, k => …, 做完)` |
| 數字滾上去 | `PK.roll(el, 到, {ms, fmt})`；要直接改字前先 `PK.roll.stop(el)` |
| 重播一個 CSS 動畫 | `PK.replay(el, '類名')` |
| 捲到才出現 | `class="rv"`（自動） |
| 看到才開始／離開就停 | `PK.once(el, fn)`／`PK.seen(el, fn)` |
| 做完一件事才打開下一段 | `<section id="x" hidden>` ＋ `PK.open('x')` |
| 一件接一件揭曉、可跳過 | `PK.seq([fn, fn…], 間隔)` |
| 畫布 | **stage**：`PK.stage(canvas, (g,w,h,t,dt) => …, {animate:true})` |
| 畫布裡的顏色 | `PK.color('accent')`、`PK.color('ink', .3)`、`PK.color('自訂變數名')` |
| 折線圖、時間軸圖 | **plot** |
| 橫向長條比較 | **bars** |
| 按住 | **hold**（要按滿才算數給 `{ms, done}`） |
| 滑桿 | **range**；切換模式 **seg**；先猜、投票、選路 **choice** |
| 拖曳、在畫布上畫 | **drag** |
| 輸入文字、數字、時間、勾選 | **field** |
| 信、卷宗、收據、報紙 | **paper**；蓋章 **stamp**；對照表 **table** |
| 畫面固定、文字往上捲 | **steps** |
| 分支故事＋結局收集 | **story**（只要給資料） |
| 在魔法書庫裡留紀念品、施法、讀進度 | **library**（單獨打開時沒作用，故事要能獨立成立） |
| 彈窗 | **dialog**；冒一句短訊 **toast**；慶祝 **burst**；複製 **copy** |
| 聲音 | **audio** |
| 存檔 | `const LS='xxx.', store=PK.store(LS)` |
| 減少動態 | `PK.reduced()`（元件都已內建，只有自己寫的動畫要管） |
| 換一塊底色 | `class="pk-band pk-theme"` ＋ 改三個主題色 |

## 新增一個元件

同一種東西在第三頁又要手寫一次時，就該抽出來。`node tools/dup.js` 會列出目前哪幾段程式在三頁以上各自手寫、抽掉最省。

1. 在 `assets/kit/` 新增 `名字.js` 和／或 `名字.css`。檔頭照其他元件寫說明區塊：
   `@component 名字 中文名`、`@group`（操作／畫面／資料／敘事／回饋）、`@since`、`@desc`、`@use`、`@count`，
   需要別的元件寫 `@needs stage`，想在元件館有示範就加 `@demo` 和 `@js`。
   `@count .pk-xxx` 數類名、`@count PK\.xxx\(` 數呼叫。
2. 跑 `node tools/kit.js`。它會登記元件、統計用量、更新元件館。
3. 打開 `kit.html#名字` 看示範和「用在哪」；跑 `node tools/check.js`。

**紀律**：元件被幾百頁用著，只能加功能，不能改既有行為或類名語意。

## 容易踩的

- `.pk-seg` 的 `set(值)` 預設會呼叫你的函式；只想改亮哪一顆，第二個參數給 `true`。
- 畫布高度由 CSS 決定。放在 flex 直欄裡要寫 `flex:1 1 0; height:0`，不然會把版面撐高。
- 遊戲這種「不動就沒得玩」的畫布給 `PK.stage(…, {always:true})`，減少動態時照樣跑。
- `PK.plot` 會用到 **stage**，但 data-use 只要寫 `plot`，相依的會自己載入。
- `html data-skin="toy|card|lab"` 的面板會加白；深色底頁面會自動改成字色調，不用自己覆寫。
