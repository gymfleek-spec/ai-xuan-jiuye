# 0.21.3｜單資產換裝：用戶指定 01 號（v0.20.0）門口待機片與首幀海報

依用戶明確選擇「01」，免費（0 扣分）將 01 號門口待機片（即 `v0.20.0` Gemini Omni 1.2 Flash 5.00s 九巷茶室門口待機片，720 × 1280、24fps、無聲 faststart）及其首幀逐像素對齊海報換入 `assets/tea-door-idle.mp4` 與 `assets/tea-door.jpg`；完整保留 `v0.21.1`/`v0.21.2` 之 Kling 3.0 Pro 入場片（`tea-entry-walkin.mp4`）、落座片（`tea-seat-idle.mp4`）、落座海報（`tea-seat.jpg`）、300ms 柔和淡出轉場與防遮臉無硬切填表版面，其餘所有 JS／CSS／HTML 零改動。

| 檔案 | 對應階段與來源說明 | 尺寸／時長 | 檔案體積 | SHA-256（前 16 碼） |
| --- | --- | --- | --- | --- |
| `assets/tea-door-idle.mp4` | 門檻待機無縫循環 v0.21.3（用戶指定 01 號／`v0.20.0` Gemini Omni 1.2 Flash 實拍：左窗落雨＋玄單扇撥扇＋九爺動態） | 720 × 1280 ／ 5.00s | 1,145,716 bytes（1.09 MB） | `a280a95a83078a2a` |
| `assets/tea-door.jpg` | 門檻靜圖海報 v0.21.3（與 01 號 `tea-door-idle.mp4` 首幀逐像素對齊） | 720 × 1280 | 179,119 bytes（175 KB） | `ba00107965031d16` |

# 0.21.2｜單資產換裝：新版生動門口待機片與對齊海報

依用戶批准重做並逐格核檢之 Kling 3.0 Pro（無聲、720 × 1280、24fps faststart 壓縮）新版門口待機片替換 `assets/tea-door-idle.mp4` 及首幀對齊海報 `assets/tea-door.jpg`（加強玄明顯來回撥扇、九爺轉頭郁耳眨眼與清晰夜雨，循環貼合 SSIM 0.9894，極淡真實茶煙無穿幫）；`tea-entry-walkin.mp4`、`tea-seat-idle.mp4`、`tea-seat.jpg` 及所有 JS/CSS/HTML 零改動。

| 檔案 | 對應階段與質檢重點 | 尺寸／時長 | 檔案體積 | SHA-256（前 16 碼） |
| --- | --- | --- | --- | --- |
| `assets/tea-door-idle.mp4` | 門檻待機無縫循環 v0.21.2（明顯撥扇＋九爺轉頭郁耳眨眼＋清晰夜雨＋極淡茶煙，循環貼合 SSIM 0.9894） | 720 × 1280 ／ 4.75s | 383,115 bytes（374 KB） | `900508fc00d1b8b4` |
| `assets/tea-door.jpg` | 門檻靜圖海報 v0.21.2（與 `tea-door-idle.mp4` 首幀逐像素對齊） | 720 × 1280 | 190,314 bytes（186 KB） | `dc91b9d4ee0262d2` |

# 0.21.0｜Kling 3.0 Pro 高真實感茶室實拍影片與逐幀對齊海報

改用已逐格核檢之 Kling 3.0 Pro（無聲、首尾幀鎖定、720 × 1280、24fps faststart 壓縮）高真實感九巷茶室實拍影片與首幀逐像素對齊海報（`tea-door.jpg`、`tea-seat.jpg`），消除舊版入場人物變形／穿椅、落座粗白茶煙條及循環接縫，並於網頁層為 `<canvas id="scene-hold">` 加入 300ms 柔和透明度淡出過渡（`prefers-reduced-motion: reduce` 即時切換無過渡）；結果頁維持既有 `desk-same-room-v2.jpg`、`jiuye-v2.png`、`book-seat.png`。

| 檔案 | 對應階段與質檢重點 | 尺寸／時長 | 檔案體積 | SHA-256（前 16 碼） |
| --- | --- | --- | --- | --- |
| `assets/tea-door-idle.mp4` | 門檻待機無縫循環（自然窗雨＋溫和撥扇＋極淡真實茶煙，循環貼合 SSIM 0.9898） | 720 × 1280 ／ 4.75s | 311,394 bytes（304 KB） | `3f1b82c26c320785` |
| `assets/tea-entry-walkin.mp4` | 推門入室（順穿兩椅之間、玄容貌一致無變形、尾段 0.45s 柔化融合至 `tea-seat.jpg` SSIM 0.9584） | 720 × 1280 ／ 8.08s | 2,934,261 bytes（2.80 MB） | `1c80e6d16d3e1cec` |
| `assets/tea-seat-idle.mp4` | 入座茶几無縫循環（自然窗雨＋柔和真實茶煙無粗白條＋眨眼撥扇，循環貼合 SSIM 0.9858） | 720 × 1280 ／ 4.75s | 411,854 bytes（402 KB） | `485e2b6cb991ac79` |
| `assets/tea-door.jpg` | 門檻靜圖海報（與 `tea-door-idle.mp4` 首幀逐像素對齊） | 720 × 1280 | 187,617 bytes（183 KB） | `a223dab131c206f5` |
| `assets/tea-seat.jpg` | 入座靜圖海報（與 `tea-seat-idle.mp4` 首幀逐像素對齊） | 720 × 1280 | 165,289 bytes（161 KB） | `793adb1235185638` |

# 0.20.0｜九巷茶室三段靜音 faststart 實拍影片動畫

在保留 v0.19.0 潔淨靜圖海報（`tea-door.jpg`、`tea-seat.jpg`）作首屏承載與 `prefers-reduced-motion: reduce`／播片降級之基礎上，v0.20.0 接入三段已逐格核檢並轉碼為 720 × 1280 靜音高速啟動（faststart）MP4 嘅九巷茶室實拍影片（共約 4.36 MB），配合 `<canvas>` 定格承接幀避免切換影片源閃黑；`tea-window.jpg` 不再打入發布包，結果頁繼續保留 `desk-same-room-v2.jpg`、`jiuye-v2.png`、`book-seat.png`。

| 檔案 | 對應階段 | 尺寸／時長 | 檔案體積 | SHA-256（前 16 碼） |
| --- | --- | --- | --- | --- |
| `assets/tea-door-idle.mp4` | 門檻待機無縫循環（左窗落雨＋玄單扇撥扇等客） | 720 × 1280 ／ 5.03s | 1,145,716 bytes（1.09 MB） | `a280a95a83078a2a` |
| `assets/tea-entry-walkin.mp4` | 推門入室環視茶室→行近茶几玄撥扇微笑邀座→定鏡入座 | 720 × 1280 ／ 8.04s | 2,355,461 bytes（2.25 MB） | `8b62329f1290cfe3` |
| `assets/tea-seat-idle.mp4` | 入座茶几無縫循環（左窗落雨＋茶煙＋玄單扇撥扇＋九爺眨眼） | 720 × 1280 ／ 5.03s | 1,068,750 bytes（1.02 MB） | `cb11447110bbcaaf` |

# 0.19.0｜九巷茶室入場三幅潔淨切圖與純網頁微動效

入口場景全面改用用戶提供嘅「九巷｜直幅空間設計 v2（青黑雨夜 × 暖金茶室）」原稿（1536 × 1024，SHA-256 `8d5c9cf42c79e2d5c3b2eaad3205f778bfa0d24d9a1c6352e4d51fae9d5966d6`）純像素裁切，剔除金框與頂部「01 門檻／02 入座／03 近窗」標籤牌，不重畫角色、零付費生圖／生片、零外鏈。舊現代辦公室入口影片（`arrival-same-room-v2.mp4`、`office-entry-same-room-v1.mp4`）與舊門圖（`office-door-a4.jpg`）不再隨發布包及單檔版打包；結果頁繼續保留 `desk-same-room-v2.jpg`、`jiuye-v2.png`、`book-seat.png`。

| 檔案 | 對應場景 | 原圖裁切 `(x, y, w, h)` | 輸出尺寸 | 檔案體積 | SHA-256（前 16 碼） |
| --- | --- | --- | --- | --- | --- |
| `assets/tea-door.jpg` | 01 門檻（首頁待機＋拍 1 推門） | `(17, 119, 482, 857)` | 482 × 857 | 169,159 bytes | `982f3426dd245418` |
| `assets/tea-window.jpg` | 03 近窗（拍 2 左望右望環視） | `(1036, 119, 484, 857)` | 484 × 857 | 180,041 bytes | `e31aff6653509150` |
| `assets/tea-seat.jpg` | 02 入座茶几（拍 3＋落座對白） | `(520, 119, 496, 857)` | 496 × 857 | 152,509 bytes | `f753e520708aef21` |

- 純網頁動效邊界：窗雨、熱茶輕煙、暖燈呼吸及黑金摺扇扇面暖金流光／星紋微閃／微風氣韻均屬零穿幫純網頁微動效（CSS / SVG / Canvas），不對靜圖裁切手腕揮動，不等同逐格角色肢體實拍動畫。

# 0.18.2｜命書目錄插畫

結果頁沿用「九巷｜直幅空間設計 v2」原稿嘅「02 入座」完整單格（501 × 921），以 `project/assets/book-seat.png` 發佈。冇重畫、冇再裁；題句放喺圖下。

# 0.14.1｜九巷茶室
圖片以用戶於本次提供的「九巷｜直幅空間設計 v2」為準。原稿 1536 × 1024，SHA-256 8d5c9cf42c79e2d5c3b2eaad3205f778bfa0d24d9a1c6352e4d51fae9d5966d6。站檔 tea-room.jpg 只剔除來源檔的附加資料；兩檔解碼後相同。沒有重畫角色。手機顯示以下三個原圖視窗，座標為左上 x,y,寬,高：

- 門檻：22,265,474,655（封面標題落在前景地板）
- 入座：522,225,490,520（兩位主角、摺扇與茶具）
- 近窗：1040,333,477,618（雨窗、街坊窗燈與茶杯）

以下是上一版備查，不再隨手機長頁發佈。

# 玄與九爺｜港漫長頁用圖

三幅皆為根據專案既有角色設定及場景重新構圖的 AI 輔助插畫，不是原設定稿的直接裁切。無燒字、格框或外站圖片。請保留原比例，以免同時裁去人物及維港。座標由左上角起算。

| 檔案 | 像素／實際容量 | 構圖與裁切焦點 | 建議替代文字 |
| --- | --- | --- | --- |
| hero.webp | 960 × 1200／383,014 bytes | 4:5 全幅；玄雙眼約 (30%,15%)，九爺雙眼約 (75%,39%)。底部中央 x22–78%、y86–96% 為深墨位，可疊淺色書名；勿切走底部。 | 維港燈火前，玄手持黑金摺扇，身旁銀灰狐九爺胸前掛着綠玉。 |
| interlude-1.webp | 1200 × 600／207,040 bytes | 2:1 遠景；左方九爺眼睛約 (27%,20%)，右方渡輪約 (84%,44%)。應保留左右兩端，勿作正方形裁切。 | 九爺坐在海旁欄杆邊，望向渡輪同水面嘅硃砂色倒影。 |
| interlude-2.webp | 1200 × 600／170,048 bytes | 2:1 俯視近景；扇軸與手指約 (60%,48%)，左邊留紙面。避免裁走下沿扇骨。 | 檯燈照住一張空白紙，玄手中嘅黑金摺扇沿對角線半開。 |

## 專案原件
- 玄及摺扇：/Users/simsonpersonal/Documents/ChatGPT/青C/output/character_design/玄_角色設定圖_v2.png
- 九爺毛色、輪廓及綠玉：/Users/simsonpersonal/Documents/ChatGPT/青C/output/character_design/九爺_灰狐角色設定圖_v2.png
- 雙主角及維港場景參照：/Users/simsonpersonal/OpenBot/Shared/AI玄學/original-scene-sequence-20261116/assets/mobile-reference.png

封面參照雙角色及場景；海旁橫插參照封面及九爺設定，摺扇橫插參照封面及玄設定。重新繪製，非實景攝影。
本輪 PNG 母圖位於 /Users/simsonpersonal/.codex/generated_images/01a1eab0-5879-7791-b4a3-68f46ec7c890/：
- 封面：call_fc08281f169d41c7a25968ad2c1854c7.png
- 海旁：call_9cf6c52ce20f419db882fcd76c8bfdb3.png
- 摺扇：call_84a2c89d888f41e9af06944b9a3dc029.png

三幅 WebP 已解碼回讀並檢視縮圖；未驗匯入長頁後的實際疊字或真機顯示。
