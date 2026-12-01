# 家人端通知原型

中文 | [English](README.en.md)

成大老年學研究所 GERO7113「智慧科技於高齡照護的應用」期末專題。

長輩在家量血壓、血氧，數字常常只有他自己看到。這個原型要驗證的是：數字傳給不在身邊的家人時，通知只寫數字，和通知寫出下一步該做什麼，家人的反應會不會不一樣。

線上版：https://gero7113-family-alert.vercel.app

## 頁面

| 頁面 | 內容 |
|---|---|
| `/` | 家人手機收到的通知。甲版只給數字，乙版給數字加下一步，四個情境 |
| `/#a`、`/#b` | 施測用。只留手機畫面和一題「你接下來會做什麼」，可接情境，例如 `/#b-spo2` |
| `/results.html` | 從資料庫讀出來的測試統計、最近的量測、家人的回報 |
| `/flow.html`、`/flow-en.html` | 家人端畫面流程（中文、英文） |
| `/box.html` | 長輩那一端的盒子外型示意（3D） |

每一頁右上角有中英切換。網址加 `?lang=en` 可以直接開英文版。

## 架構

```
瀏覽器（靜態網頁）
   │  fetch
   ▼
後端：Vercel Serverless Functions（api/）
   │  REST，金鑰放在環境變數
   ▼
資料庫：Supabase（Postgres）
```

瀏覽器不直接連資料庫。門檻卡的判斷在後端做，規則寫在 `rules.js`，後端和瀏覽器共用同一份；連不到後端時瀏覽器才自己算，並且會顯示沒有存到。

### 後端 API

| 方法 | 路徑 | 做什麼 |
|---|---|---|
| POST | `/api/reports` | 收家人的回報，照門檻卡算出建議，把量測和回報存進資料庫 |
| GET | `/api/reports` | 最近 20 筆回報 |
| GET | `/api/readings` | 最近 14 筆量測 |
| POST | `/api/responses` | 存一筆施測作答（版本、情境、選項、秒數） |
| GET | `/api/responses` | 甲版和乙版的作答統計 |

### 資料表

結構在 `supabase/schema.sql`。

- `readings`：量測（血壓、血氧或沒量）和它落在門檻卡的哪一區
- `family_reports`：家人的回報和系統給的建議，連到一筆量測
- `test_responses`：施測作答

三張表都開了列級安全，只允許讀取和新增。

## 在自己電腦上跑

需要 Node 18 以上和 Vercel CLI。

```bash
cp .env.example .env.local   # 填入 Supabase 的網址和 publishable key
npm test                     # 檢查門檻卡規則
npx vercel dev               # http://localhost:3000
```

## 注意

- 所有數字都是假資料，沒有任何真人的資料。
- 門檻和建議是示意內容，不是醫療建議。
- 程式由組員與 Claude（Anthropic）協作完成。
