# 排球情蒐系統 Volleyball Scouting

逐球記錄的排球比賽分析工具，給學校與社團球隊場邊使用：每一球幾秒內記錄完成，比賽當下就能看到分析（陣容正負分、接發球品質 → 攻擊結果、舉球分配等）。

**線上版：** https://volleyball-scouting.pages.dev/（免安裝，手機就能用）

## 功能

- 一鍵逐球記錄：發球類型、接發球品質、攻擊位置與方式、攔網人數、失誤類型、舉球分配
- 內建排球規則：輪轉、自由球員替換、換人由系統把關；接發隊第一次攻擊結束前保持輪轉站位，之後切換常用陣型（後排 5 號位自由球員、6 號位主攻），反輪自動警示
- 球員以「球隊＋背號」識別；每一球同時儲存雙隊場上六人陣容，支援陣容層級正負分
- 快速模式與鍵盤快捷鍵、賽制設定、歷史紀錄編輯與比分校正
- 即時分析、CSV 匯出；雲端同步需存取密碼（Cloudflare Secret `ACCESS_CODE`，不在程式碼內）

## 專案結構

```
public/index.html        前端（vanilla JavaScript 單頁應用）
functions/api/[[path]].js 後端 API（Cloudflare Pages Functions）
schema.sql               D1 資料庫結構（球隊、球員、比賽、每一球）
wrangler.toml            Cloudflare Pages / D1 綁定設定
```

## 部署

Cloudflare Pages 專案 `volleyball-scouting` 連接本 repo，push 到 `main` 自動部署。
D1 資料庫 `volleyball-scouting` 以 binding `DB` 綁定（見 `wrangler.toml`，含 database_id，非密鑰）。
雲端同步密碼以 Cloudflare Pages Production Secret `ACCESS_CODE` 設定，不寫入 repo。
