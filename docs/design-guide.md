# 介面規範

做新頁面或改舊頁面時照這份做。色碼在 `src/styles/`（`colors.css`、`colors-more.css`、`theme-mono.css`、`theme-pro.css`），`src/theme/themePalettes.js` 是同一份，兩邊要一樣。

## 一頁怎麼排

由上往下，照重要程度：

1. 一塊深色大塊 `.hero-block`：這一頁最重要的一件事，一個大數字、一句話、最多兩個按鈕。一頁只用一塊。
2. 要處理的事：`<HomeCard block="attention">`，是誰、為什麼、按哪裡。沒有事就寫「都處理好了」。
3. 看一眼就好的：課表、進度、比賽倒數、選手回饋。一張卡片一件事。
4. 詳細內容放分頁 `TextTabs`，寬的表格放左邊，要填的放右邊。

先看全隊或組別，點選手才進個人。

```jsx
<div className="home-wrap grid gap-3.5">
  <div className="meet-flow">
    <section className="hero-block flex flex-col justify-between gap-4 p-4 sm:p-5">…</section>
    <HomeCard block="attention" title="要處理" count="3 件">…</HomeCard>
    <HomeCard block="races" title="接下來的比賽" count={5}>…</HomeCard>
  </div>
  <TextTabs label="…" items={tabs} value={tab} onChange={setTab} />
</div>
```

`.home-wrap` 量的是內容區寬度，不是螢幕，側邊欄打開或收起來會自己重排。

## 顏色

| 用在哪裡 | class | 變數 |
| --- | --- | --- |
| 整頁底色 | `bg-paper` | `--bg-paper` |
| 側邊欄、最上面那列 | `.app-chrome` | `--bg-side` |
| 卡片內容 | `.field-sheet`、`bg-surface` | `--bg-surface` |
| 卡片標題列 | `.card-band`；四周留 1rem 的卡片用 `.band-top` | `--bg-band` |
| 選手回饋、比賽的標題列 | `.card-second` | `--bg-second` |
| 要留意、要處理的標題列 | `bg-alert-tint` | `--bg-alert-tint` |
| 課表格子，一般／高強度 | `.cell`／`.cell-hard` | `--bg-cell`／`--bg-cell-hard` |
| 深色大塊 | `.hero-block` | `--hero-*` |

- 搭配色只給「選手回饋」和「比賽」。
- `text-alert` 只給要留意的人，不拿來裝飾。
- 不寫死色碼，換配色才不會壞。
- 字和底的對比至少 4.5:1（WCAG 1.4.3），`src/theme/__tests__/contrastWcag.test.js` 會檢查。

## 外觀選項

8 項新樣子都能換回原本的，每台裝置自己選（`localStorage` 的 `mingde_look_off`），不進資料庫。清單在 `src/theme/look.js`，畫面在「設定 → 外觀」和調色盤按鈕。

- `src/styles/` 是原本的樣子，`src/index.css` 只排順序，順序不可調換。新樣子全部寫在 `src/look.css`，每一條用 `html[data-look~='…']` 開頭，測試會檢查。
- 元件只加記號 class，記號本身沒有樣式。要換元件或文字才用 `useLookOn('…')`。
- 改完兩種都要看：全部用新的、全部用原本的。

| 項目 | 新的樣子 | 元件上的記號 |
| --- | --- | --- |
| `nav` | 側邊欄和最上面那列整塊主色，內容區淺灰，卡片標題下面一條 3px 的線 | `.app-chrome`、`.top-chrome` |
| `main` | 主課整塊深色，熱身緩和淡底 | `.plan-main`、`.plan-side`、`.meet-list` |
| `pattern` | 空白 打基礎、恢復；斜線 練專項、停練；橫線 減量、段考；實心 比賽期、測驗；搭配色加粗底線 比賽 | `phasePattern()` 給的 `pt-*`，小圖例加 `pt-sm` |
| `link` | 一塊一顆實心按鈕，其他是底線字；要選的格子有框，選中的加粗 | `.border-line`、`.tint-btn` 會自動套用；其他加 `link-btn`、`link-text`，一定要有框的加 `link-pick` |
| `tabs` | 玻璃只給主要分頁，頁面裡的分頁用底線 | `.wk-seg`、`.page-tabs` |
| `glass` | 按鈕四種液態玻璃，見下面。打開時 `link`、`tabs` 讓開（`activeLooks()`） | `btn-sub`、`btn-risk`、`icon-btn`、`pick-bar`、`tab-bar`、`row-btns` |
| `icons` | 自己畫的田徑圖示 | `src/components/ui/TrackIcons.jsx` |
| `num` | 數字用 Barlow Condensed，中文不變 | 不用加 |

### 按鈕（`glass`）

| 種類 | 什麼時候用 | 怎麼寫 |
| --- | --- | --- |
| 主要 | 發布、送出、存。一塊一顆，主色 | `bg-track text-white rounded-xs` |
| 次要 | 取消、更多、匯出、加一堂。透明 | `border border-line bg-surface rounded-xs`、`tint-btn`；同一塊已經有主要的，加 `btn-sub`；只有圖示的加 `icon-btn` |
| 選一個 | 分頁、組別、日期、幾分 | 外層 `wk-seg`、`tab-bar` 或 `pick-bar`，每一格寫 `aria-pressed` |
| 刪除 | 刪除、清掉。紅字 | 加 `btn-risk` |

- 清單每一列的一排小按鈕不換玻璃，外層加 `row-btns`：維持底線，列高不變。
- 名單、課表卡片、數字維持實色。按鈕不用 `backdrop-filter`，一頁上百顆會掉格。

要選的按鈕要寫 `aria-pressed`、`aria-checked` 或 `role`，不然會被當成一般按鈕，只剩底線。

## 燈號

停練紅 > 留意黃 > 已啟用綠 > 未啟用空心，一人只亮一顆，旁邊一定有字（WCAG 1.4.1）。判斷在 `src/features/status-light/statusLight.js`，「留意」和首頁「需要留意」用同一個。

## 字

- 內文 16px，日期地點 14px，最小 11px（只給手機最下面的分頁列）。用 rem，字級可以調。
- 大數字用 `font-scoreboard`，一頁一個。配速寫每 200m 幾秒。
- 寫人和數字，不寫形容詞。按鈕寫會發生什麼事。畫面上不解釋設計理由。

## 其他

- 保留液態玻璃：卡片 `.field-sheet`，主要分頁和手機分頁列 `.liquid-glass`。視窗和選單用實色。
- 不畫實線框，有框的是要填的欄位。能按的最矮 44px（WCAG 2.5.5）。
- 表格在手機上改成一人一張，不左右拉。
- 每個新頁面看過 1912×912、1180×820、820×1180、744×1133、390×844，加一次特大字和一套深色配色。
