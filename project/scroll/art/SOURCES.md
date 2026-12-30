# 0.30.0｜Phase 4 開盤 Take A 影片整合、video.currentTime 聲畫同步與開卷轉場優化

維持 Phase 1（`v0.28.2`）入場片／入座循環片零回歸及命盤計算、文案、方案不變，完成四項升級：① 零轉碼原檔置換已批准 Take A 開盤影片 `assets/tea-ritual-spell.mp4`（來源 `v030-ritual-audio-fix/phase3-take-A-v1/Xuan-Jiuye-Take-A-8s.mp4`，`720×1280`、`24fps`、精準 `8.000s`、192 格、H.264 High `yuv420p`、`+faststart`、`1,458,642 B`／`1.39 MiB`；音軌 `48000 Hz` 立體聲 AAC `192 kbps`，延續原玄香港粵語男聲配音與茶室分軌混音，0 硬字幕）；② 取代純 CSS `animation-delay`，改由 `video.currentTime`（優先 `requestVideoFrameCallback`，配 `requestAnimationFrame`／`timeupdate` 相容回退）精準驅動三條命盤簽與開卷印章（`2.70s` 命格、`4.10s` 關口約 `0.30s` 淡入對齊 `4.48s`「喺度。」、`5.50s` 九爺、`6.80s` 印章），首幀上屏前嚴格隱藏、緩衝暫停並按實際片內時間續接、重入徹底重設，保留 `prefers-reduced-motion: reduce` 與降級流程；③ 移除命書首屏必要圖片 `loading="lazy"`，於開盤播放期間非阻塞預載並執行 `img.decode()`，加入 `#0d1211` 收暗背景延續與深色佔位，確保 `ended` 單次開卷零閃白；④ 強化 `NotAllowedError` 靜音回退時聲音掣真實狀態同步與一撳開聲，並確認長化名與手機安全區不爆版。

| 檔案 | 對應階段與來源說明 | 尺寸／時長 | 檔案體積 | SHA-256（前 16 碼） |
| --- | --- | --- | --- | --- |
| `assets/tea-ritual-spell.mp4` | Phase 4 Take A 開盤特效＋原玄香港粵語配音與茶室混音（來源 `v030-ritual-audio-fix/phase3-take-A-v1/Xuan-Jiuye-Take-A-8s.mp4`，零轉碼直入，`24fps`、192 格、H.264 High `yuv420p`＋`48kHz` 立體聲 AAC `192 kbps`、`+faststart`、0 硬字幕） | 720 × 1280 ／ 8.00s | 1,458,642 bytes（1.39 MiB） | `0f59146244da2dee` |
| `assets/seat-watching-loop.mp4` | 沿用 `v0.28.2` Phase 1 遮罩精修柔和薄茶煙無縫循環片（原檔不變） | 720 × 1280 ／ 8.00s | 899,654 bytes（0.86 MiB） | `fc1cc1529885f1a8` |
| `assets/entry-push-tea.mp4` | 沿用 `v0.27.1` 高清 29.92 秒雨夜石級開場片（原檔不變） | 720 × 1280 ／ 29.92s | 10,447,462 bytes（9.96 MiB） | `b1aea4e0392bbb27` |
| `assets/seat-push-tea-end.jpg` | 沿用 `v0.27.1` 末格入座定鏡靜圖與減少動態／冷網托底圖（原檔不變） | 720 × 1280 | 117,869 bytes（115.1 KB） | `481442b975664083` |
| `assets/cover-tea-fan-loop.mp4` | 沿用 `v0.26.8` 30.00 秒 R2 高清銳化 1080p 動態封面片（原檔不變） | 1080 × 1920 ／ 30.00s | 8,884,413 bytes（8.47 MiB） | `e9b00ddd564f7994` |

# 0.29.1｜Phase 2 收尾修復：v2 潔淨起盤母帶、首格對齊 8s 開卷計時、320×568 簽條微調與真 404 頁

維持 Phase 1（`v0.28.2`）與 `v0.29.0` 雙影片固定舞台零回歸，完成四項收尾修復：① 置換 v2 潔淨版中式魔法起盤母帶 `assets/tea-ritual-spell.mp4`（來源 `v028-continuity-plan/assets/tea-ritual-spell.mp4`，Google Flow Omni 1.2 Flash 首尾定格生成＋FFmpeg 母帶封裝；`720×1280`、`24fps`、精準 `8.000s`、192 格、H.264 High `yuv420p`、`+faststart`、`1,395,368 B`／`1.33 MiB`；音軌 `48000 Hz` 立體聲 AAC `128 kbps`、`-16.2 LUFS`、True Peak `-1.7 dBTP`、無損保留已過審版 A 粵語配音＋法術音效；第 0 格對齊 `seat-watching-loop.mp4` SSIM `0.9802`、尾 `0.50s` 平滑收暗至 `#0d1211`；100% 素面黑金摺扇無字、古銅渾天儀零過曝、0 硬字幕）；② 於 `ziwei.js` 及 `scroll/reader.mjs` 將起盤自動開卷對齊影片播畢 `ended`（並由首格上屏／`playing` 起計滿 `8.05s` 兜底，保留 `9.5s` 逾時與異常降級），確保冷／暖網均完整播足 `8.00s`、絕不截斷尾句與收暗，略過及開卷仍 `0ms` 清音；③ 於 `scroll/visit.css` `@media(max-height:600px)` 收緊 `.ritual-bottom` 內距與簽條行距，確保 `320×568` 下 `.ritual-lead` 完全落於漸層框內；④ 於建置輸出加入純靜態 `public-preview/404.html`（嚴格 CSP、零外鏈、零本機路徑，納入 `release-manifest.json`），令未存在路徑真正回傳 HTTP `404`。

| 檔案 | 對應階段與來源說明 | 尺寸／時長 | 檔案體積 | SHA-256（前 16 碼） |
| --- | --- | --- | --- | --- |
| `assets/tea-ritual-spell.mp4` | Phase 2 v2 潔淨起盤特效＋版 A 粵語配音（來源 `v028-continuity-plan/assets/tea-ritual-spell.mp4`，`24fps`、192 格、H.264 High `yuv420p`＋`48kHz` 立體聲 AAC `128 kbps`、`-16.2 LUFS`、`-1.7 dBTP`、`+faststart`、首格對齊 SSIM `0.9802`、素面黑金扇無字、尾 `0.50s` 收暗至 `#0d1211`、0 硬字幕） | 720 × 1280 ／ 8.00s | 1,395,368 bytes（1.33 MiB） | `563614a8d7267f6f` |
| `assets/seat-watching-loop.mp4` | 沿用 `v0.28.2` Phase 1 遮罩精修柔和薄茶煙無縫循環片（原檔不變） | 720 × 1280 ／ 8.00s | 899,654 bytes（0.86 MiB） | `fc1cc1529885f1a8` |
| `assets/entry-push-tea.mp4` | 沿用 `v0.27.1` 高清 29.92 秒雨夜石級開場片（原檔不變） | 720 × 1280 ／ 29.92s | 10,447,462 bytes（9.96 MiB） | `b1aea4e0392bbb27` |
| `assets/seat-push-tea-end.jpg` | 沿用 `v0.27.1` 末格入座定鏡靜圖與減少動態／冷網托底圖（原檔不變） | 720 × 1280 | 117,869 bytes（115.1 KB） | `481442b975664083` |
| `assets/cover-tea-fan-loop.mp4` | 沿用 `v0.26.8` 30.00 秒 R2 高清銳化 1080p 動態封面片（原檔不變） | 1080 × 1920 ／ 30.00s | 8,884,413 bytes（8.47 MiB） | `e9b00ddd564f7994` |

# 0.29.0｜Phase 2 中式魔法起盤特效＋版 A 粵語配音（`tea-ritual-spell.mp4`）

保持 Phase 1（`v0.28.2`）雙影片固定舞台與 `seat-watching-loop.mp4` 零回歸，依 `v028-continuity-plan/visual-motion-plan.md` §2 及 `v028-continuity-plan/spell-vo-spec.md` §2 接入 8.00 秒中式魔法起盤特效片 `assets/tea-ritual-spell.mp4`（來源 `v028-continuity-plan/assets/tea-ritual-spell.mp4`，Google Flow Omni 1.2 Flash 生成＋FFmpeg 兩段式響度與尾段收暗封裝；`720×1280`、`24fps`、`8.000s`、192 格、H.264 High `yuv420p`、`+faststart`、`2,412,583 B`／`2.30 MiB`；音軌 `48000 Hz` 立體聲 AAC `128 kbps`、`-16.2 LUFS`、True Peak `-1.7 dBTP`、尾 `0.35s` 平滑淡出並收暗至 `#0d1211`；第 0 格對齊 `seat-watching-loop.mp4` SSIM `0.9772`；內含主選版 A 粵語配音與中式法術音效，0 硬字幕、0 亂碼字）。前端實作起盤零閃交棒（`Video B` 托底至 `Video A` 首格經 `requestVideoFrameCallback`／雙 `rAF` 確認上屏後再卸載）、`2.5s` 解碼／卡播逾時保護、繼承 `soundEnabled`＋`allowMutedFallback: true`、`.ritual-top` 輕量聲音切換掣（雙向同步）、略過／`8.1s` 開卷即時靜音暫停卸載清音、更新 `.ritual-lead` 為「玄展扇起卦，校準生辰星位……」，並清理 `public-preview/` 中不再引用之舊 `assets/tea-ritual-ink.mp4`，維持 0 雙字幕與 `prefers-reduced-motion: reduce` 嚴格 0 MP4／0 音頻請求。

| 檔案 | 對應階段與來源說明 | 尺寸／時長 | 檔案體積 | SHA-256（前 16 碼） |
| --- | --- | --- | --- | --- |
| `assets/tea-ritual-spell.mp4` | Phase 2 中式魔法起盤特效＋版 A 粵語配音（來源 `v028-continuity-plan/assets/tea-ritual-spell.mp4`，`24fps`、192 格、H.264 High `yuv420p`＋`48kHz` 立體聲 AAC `128 kbps`、`-16.2 LUFS`、`-1.7 dBTP`、`+faststart`、首格對齊 SSIM `0.9772`、0 硬字幕） | 720 × 1280 ／ 8.00s | 2,412,583 bytes（2.30 MiB） | `071b903d6ff9cd88` |
| `assets/seat-watching-loop.mp4` | 沿用 `v0.28.2` Phase 1 遮罩精修柔和薄茶煙無縫循環片（原檔不變） | 720 × 1280 ／ 8.00s | 899,654 bytes（0.86 MiB） | `fc1cc1529885f1a8` |
| `assets/entry-push-tea.mp4` | 沿用 `v0.27.1` 高清 29.92 秒雨夜石級開場片（原檔不變） | 720 × 1280 ／ 29.92s | 10,447,462 bytes（9.96 MiB） | `b1aea4e0392bbb27` |
| `assets/seat-push-tea-end.jpg` | 沿用 `v0.27.1` 末格入座定鏡靜圖與減少動態／冷網托底圖（原檔不變） | 720 × 1280 | 117,869 bytes（115.1 KB） | `481442b975664083` |
| `assets/cover-tea-fan-loop.mp4` | 沿用 `v0.26.8` 30.00 秒 R2 高清銳化 1080p 動態封面片（原檔不變） | 1080 × 1920 ／ 30.00s | 8,884,413 bytes（8.47 MiB） | `e9b00ddd564f7994` |

# 0.28.2｜Phase 1 單檔置換：0 點數遮罩精修清零螺旋茶煙循環片（`seat-watching-loop.mp4`）

維持 `v0.28.0`／`v0.28.1` 前端邏輯、`reading.js` 與 `reading.css` 逐位元不變，單檔置換以 0 點數於既有 `cand4` 遮罩精修之循環片 `assets/seat-watching-loop.mp4`（來源 `v028-continuity-plan/assets/seat-watching-loop.mp4`，取全片 5% 時域低分位還原原始清晰合扇／玄手／暗袍背景，並於杯口至合扇下方 `y=875..1102` 疊加 192 格精準週期柔和薄茶氣，零螺旋／「@」形煙霧、合扇無遮，完整保留玄與九爺眨眼、雨窗、暖燈與原色域；`720×1280`、`24fps`、`8.000s`、192 格、H.264 `yuv420p`、0 音軌、`+faststart` `moov@32 < mdat@3072`、`899,654 B`／`0.86 MiB`，原生 YUV 首尾 SSIM `0.9908`、亮度相對差 `0.362%`）。

| 檔案 | 對應階段與來源說明 | 尺寸／時長 | 檔案體積 | SHA-256（前 16 碼） |
| --- | --- | --- | --- | --- |
| `assets/seat-watching-loop.mp4` | Phase 1 遮罩精修柔和薄茶煙無縫循環片（0 點數精修自 `cand4`，來源 `v028-continuity-plan/assets/seat-watching-loop.mp4`，`24fps`、192 格、無音軌、`+faststart`、YUV SSIM `0.9908`） | 720 × 1280 ／ 8.00s | 899,654 bytes（0.86 MiB） | `fc1cc1529885f1a8` |
| `assets/entry-push-tea.mp4` | 沿用 `v0.27.1` 高清 29.92 秒雨夜石級開場片（原檔不變，6000ms 首格逾時） | 720 × 1280 ／ 29.92s | 10,447,462 bytes（9.96 MiB） | `b1aea4e0392bbb27` |
| `assets/seat-push-tea-end.jpg` | 沿用 `v0.27.1` 末格入座定鏡靜圖與減少動態／冷網托底圖（原檔不變） | 720 × 1280 | 117,869 bytes（115.1 KB） | `481442b975664083` |
| `assets/cover-tea-fan-loop.mp4` | 沿用 `v0.26.8` 30.00 秒 R2 高清銳化 1080p 動態封面片（不變） | 1080 × 1920 ／ 30.00s | 8,884,413 bytes（8.47 MiB） | `e9b00ddd564f7994` |

# 0.28.1｜Phase 1 衝 100 分收尾修訂：置換柔和薄茶煙循環片（`seat-watching-loop.mp4`）與清理舊本機路徑

保留 `v0.28.0` 工程面滿分（`85/85`）之雙影片固定舞台零閃切、預載與四視窗安全區前端邏輯（零前端程式改動），進行兩項收尾修訂：① 置換重抽之柔和自然薄茶氣循環片 `assets/seat-watching-loop.mp4`（來源 `v028-continuity-plan/assets/seat-watching-loop.mp4`，`720×1280`、`24fps`、`8.000s`、192 格、H.264 `yuv420p`、無音軌、`+faststart` `moov@32 < mdat@3184`、`1,635,085 B`／`1.56 MiB`，首尾格 YUV SSIM `0.9909`、亮度差 `0.126%`／相對 `0.559%`，消除中段濃霧螺旋圈、合扇清晰無遮）；② 清理本文件歷史章節 8 處及測試檔 1 處舊本機絕對路徑，確保 `project/` 內無本機帳戶路徑外洩。

| 檔案 | 對應階段與來源說明 | 尺寸／時長 | 檔案體積 | SHA-256（前 16 碼） |
| --- | --- | --- | --- | --- |
| `assets/seat-watching-loop.mp4` | Phase 1 柔和薄茶煙無縫循環片（Google Flow Omni 1.2 Flash 以 `seat-push-tea-end.jpg` 鎖首尾幀，來源 `v028-continuity-plan/assets/seat-watching-loop.mp4`，`24fps`、192 格、無音軌、`+faststart`、YUV SSIM `0.9909`） | 720 × 1280 ／ 8.00s | 1,635,085 bytes（1.56 MiB） | `d37dae606c30b6f0` |
| `assets/entry-push-tea.mp4` | 沿用 `v0.27.1` 高清 29.92 秒雨夜石級開場片（原檔不變，6000ms 首格逾時） | 720 × 1280 ／ 29.92s | 10,447,462 bytes（9.96 MiB） | `b1aea4e0392bbb27` |
| `assets/seat-push-tea-end.jpg` | 沿用 `v0.27.1` 末格入座定鏡靜圖與減少動態／冷網托底圖（原檔不變） | 720 × 1280 | 117,869 bytes（115.1 KB） | `481442b975664083` |
| `assets/cover-tea-fan-loop.mp4` | 沿用 `v0.26.8` 30.00 秒 R2 高清銳化 1080p 動態封面片（不變） | 1080 × 1920 ／ 30.00s | 8,884,413 bytes（8.47 MiB） | `e9b00ddd564f7994` |

# 0.28.0｜Phase 1 雙影片固定舞台零閃切與持續循環入座背景（`seat-watching-loop.mp4`）

依 Phase 1 規格（`v028-continuity-plan/visual-motion-plan.md` §1.1–§1.2）接入以 `assets/seat-push-tea-end.jpg` 首尾鎖幀生成之 8.00 秒無聲循環片 `assets/seat-watching-loop.mp4`（`720×1280`、`24fps`、192 格、H.264 `yuv420p`、無音軌、`+faststart`、`1,956,490 B`、首尾格 YUV SSIM `0.9894`、亮度差 `0.63%`）。取消 `meet()` 跨容器 DOM 搬移，於固定底層舞台設 `#scene-poster`（`z-index: 1`）、`#scene-video-a`（`z-index: 2`）、`#scene-video-b`（`z-index: 3`）及 `#scene-hold`（`z-index: 4`）；封面 `0` 預載、入場片穩播至 `t ≥ 18.0s` 背景預載 Video B、播畢 `ended` 經首格回調 `0ms` 同格交棒並於下一幀釋放 Video A；五題→1/2 情境→2/2 細節→過渡→生辰全程持續播唔重載；「直接揀問題」鎖當前格以 `220ms ease-out`（最長 `800ms` 逾時托底）柔化交棒至 `seat-watching-loop.mp4`／`seat-push-tea-end.jpg`；`prefers-reduced-motion: reduce` 全程維持 `0` MP4 請求；`320×568` 修正 `.art-frame` `translateY(-7%)` 與 `.consult-body` 上緣安全區確保四視窗玄與九爺雙眼神無遮擋。

| 檔案 | 對應階段與來源說明 | 尺寸／時長 | 檔案體積 | SHA-256（前 16 碼） |
| --- | --- | --- | --- | --- |
| `assets/seat-watching-loop.mp4` | Phase 1 選項背景無縫循環片（Google Flow Omni 1.2 Flash 以 `seat-push-tea-end.jpg` 鎖首尾幀，來源 `v028-continuity-plan/assets/seat-watching-loop.mp4`，`24fps`、192 格、無音軌、`+faststart`、SSIM `0.9894`） | 720 × 1280 ／ 8.00s | 1,956,490 bytes（1.87 MiB） | `1473ef4fff6a74cb` |
| `assets/entry-push-tea.mp4` | 沿用 `v0.27.1` 高清 29.92 秒雨夜石級開場片（原檔不變，6000ms 首格逾時） | 720 × 1280 ／ 29.92s | 10,447,462 bytes（9.96 MiB） | `b1aea4e0392bbb27` |
| `assets/seat-push-tea-end.jpg` | 沿用 `v0.27.1` 末格入座定鏡靜圖與減少動態／冷網托底圖（原檔不變） | 720 × 1280 | 117,869 bytes（115.1 KB） | `481442b975664083` |
| `assets/cover-tea-fan-loop.mp4` | 沿用 `v0.26.8` 30.00 秒 R2 高清銳化 1080p 動態封面片（不變） | 1080 × 1920 ／ 30.00s | 8,884,413 bytes（8.47 MiB） | `e9b00ddd564f7994` |

# 0.27.0｜方案 A 隔離候選接入高清 29.92 秒雨夜石級開場片與末格入座靜圖（零重壓、0 付費生成）

依用戶拍板收貨之高清開場成片 `entry-intro-from-6s-slow-v1.mp4`（由原片第 6 秒雨夜燈籠石級第一身視角起，0.72× 光流補格慢行對齊開場三句粵語獨白，接九巷木門開啟、玄推茶邀請與觀眾入座結尾，內嵌乾淨工作室繁中字幕）及對應末格入座靜圖 `entry-intro-from-6s-end.jpg` 原檔逐位元直入 `assets/entry-push-tea.mp4` 與 `assets/seat-push-tea-end.jpg`（全程零降碼率重壓）；完整保留 `v0.26.8` 1080×1920 高清動態封面 `cover-tea-fan-loop.mp4`（`e9b00ddd564f7994`）與首幀 `cover-tea-fan-poster.jpg`（`88f9d7aadea5536e`）、已鎖定首屏新文案、任意格無雙扇鬼影切入、1.5 秒首格逾時與 2.5 秒卡播保護，同時將整段播放最大上限調升至 `38000ms` 配合 `29.917s` 完整播完，並停用網頁端額外字幕槽顯示以杜絕雙重字幕。

| 檔案 | 對應階段與來源說明 | 尺寸／時長 | 檔案體積 | SHA-256（前 16 碼） |
| --- | --- | --- | --- | --- |
| `assets/entry-push-tea.mp4` | 高清 29.92 秒雨夜石級開場片（逐位元直入自 `intro-from-6s/entry-intro-from-6s-slow-v1.mp4`，H.264 High `yuv420p`、`24fps`、`2.79 Mbps`、原生粵語音軌＋內嵌繁中字幕、`faststart`） | 720 × 1280 ／ 29.92s | 10,447,462 bytes（9.96 MiB） | `b1aea4e0392bbb27` |
| `assets/seat-push-tea-end.jpg` | 對應末格入座定鏡靜圖（逐位元直入自 `intro-from-6s/entry-intro-from-6s-end.jpg`，播完入座底圖） | 720 × 1280 | 117,869 bytes（115.1 KB） | `481442b975664083` |
| `assets/cover-tea-fan-loop.mp4` | 沿用 `v0.26.8` 30.00 秒 R2 高清銳化 1080p 動態封面片（不變） | 1080 × 1920 ／ 30.00s | 8,884,413 bytes（8.47 MiB） | `e9b00ddd564f7994` |
| `assets/cover-tea-fan-poster.jpg` | 沿用 `v0.26.8` 1080p 封面首幀／降級圖（不變） | 1080 × 1920 | 273,853 bytes（267.4 KB） | `88f9d7aadea5536e` |

# 0.26.8｜30.00 秒 R2 高清銳化 1080×1920 動態封面與配套首幀（0 付費生成）

回應「條片清晰啲」要求，改由 R2 高碼率母帶 `cover-tea-fan-review-R2/cover-R2-master.mp4`（`720×1280`、`1.83 Mbps`、CRF 15，非已被壓縮至 `717 kbps` 之舊版）出發，完整保留 `v0.26.7` 全套 R2 自然變奏動作（玄三幅度順向輕撥共 10 輪、眨眼呼吸、九爺轉頭耳動、茶煙順向上飄、雨窗動態及茶杯等比安全位 `y=1531.5/1920 = 79.77%`），以雙段對比自適應銳化＋高精度 Lanczos 等比升頻至 **`1080×1920`**（`cas=0.35 → scale=1080:1920:lanczos+accurate_rnd+full_chroma_int → cas=0.45`，H.264 High L4.0 `yuv420p` BT.709、CRF 21 `preset slow`、`aq-mode=2`、`deblock=-1,-1`、無音軌、`faststart`、`2.37 Mbps`、`8,884,413 B`，碼率較 `v0.26.7` 提升 `3.3×`、像素數提升 `2.25×`），並由新版第 0 格直出 `1080×1920` 首幀靜圖（RGB MAD `2.581/255`，吻合「展開嘅黑金摺扇」讀屏描述），雙檔封存於 `v0268-cover-fan-r2-1080p/`；CSS、19/19 核准文案、`entry-intro-v26.mp4`、`seat-end-v26.jpg` 及播片互動邏輯零改動。

| 檔案 | 對應階段與來源說明 | 尺寸／時長 | 檔案體積 | SHA-256（前 16 碼） |
| --- | --- | --- | --- | --- |
| `assets/cover-tea-fan-loop.mp4` | 30.00 秒 R2 高清銳化 1080p 封面片（母帶 `cover-R2-master.mp4` 經雙段 CAS＋Lanczos 升頻，720 格、H.264 High L4.0 `yuv420p` BT.709、`2.37 Mbps`、無聲、faststart `moov@32 < mdat@9595`） | 1080 × 1920 ／ 30.00s | 8,884,413 bytes（8.47 MiB） | `e9b00ddd564f7994` |
| `assets/cover-tea-fan-poster.jpg` | 逐像素對齊 1080p 靜態首幀／減少動態降級圖（新版 MP4 第 0 格直出，`q=2`，RGB MAD `2.581/255`，展開黑金摺扇） | 1080 × 1920 | 273,853 bytes（267.4 KB） | `88f9d7aadea5536e` |

# 0.26.7｜30.00 秒 R2 自然變奏「玄三幅度輕撥眨眼＋九爺微動＋茶煙順向上飄＋雨窗」封面

依用戶指定來源 `Xuan-Jiuye-Cover-R2/cover-tea-fan-loop-R2.mp4` 及配套首幀 `cover-tea-fan-poster-R2.jpg`（已封存於 `v0267-cover-fan-r2/`，規格見 `Review-R2.md`）進行單資產無損替換（免重編碼）：保留原角色、固定鏡位與茶杯安全位（杯底 `y=1021px <= 1025px`），玄改為三種幅度順向輕撥共 10 輪並加入自然眨眼與呼吸微動，九爺獨立轉頭、眨眼與耳動，前景茶煙 `720/720` 順向上飄，雨窗保留玻璃內動態，兩半段不再原樣重複（`30.000s`、`720` 格、`24fps`、BT.709、無音軌、`faststart`、`2,697,953 B`，較 `v0.26.6` 減輕 `32.7%`）；同步替換第 0 格對齊靜態首幀圖（RGB MAD `1.621/255`，吻合「展開嘅黑金摺扇」讀屏描述）；CSS、19/19 核准文案、`entry-intro-v26.mp4`、`seat-end-v26.jpg` 及播片互動邏輯零改動。

| 檔案 | 對應階段與來源說明 | 尺寸／時長 | 檔案體積 | SHA-256（前 16 碼） |
| --- | --- | --- | --- | --- |
| `assets/cover-tea-fan-loop.mp4` | 30.00 秒 R2 自然變奏封面片（來源 `cover-tea-fan-loop-R2.mp4`，720 格、H.264 High L3.1 `yuv420p` BT.709、無聲、faststart `moov@32 < mdat@9501`） | 720 × 1280 ／ 30.00s | 2,697,953 bytes（2.57 MiB） | `33ce67df6d8f5e31` |
| `assets/cover-tea-fan-poster.jpg` | 逐像素對齊靜態首幀／減少動態降級圖（來源 `cover-tea-fan-poster-R2.jpg`，MP4 第 0 格輸出，RGB MAD `1.621/255`，展開黑金摺扇） | 720 × 1280 | 118,710 bytes（115.9 KB） | `51b17945bdf330aa` |

# 0.26.6｜30.00 秒中等輕鬆節奏「玄持續輕撥摺扇＋茶煙 100% 順向上飄」雙層錯相封面（0 付費生成）

依視覺動效規格（`v0266-cover-fan-30s/visual/cover-fan-30s-spec.md`）進行單資產替換：回應「直接輕撥同茶煙 30 秒，節奏中等輕鬆」，沿用最佳純撥扇核心段 `V5-Master12s-SitTeaFan.mp4` `F196–F218`（零收扇／零九爺伏低倒轉），以雙層錯相獨立循環編成精準 `30.000s`（`720` 格 @ `24fps`）：主畫面由 `44` 格對稱輕撥拼 3 週期無縫上下文並經雙向重疊區塊運動補償（`minterpolate` `aobmc` `bidir`）優雅放緩至中等輕鬆節奏 **`2.500s`／輪（`60` 格 × 12 輪）**，中段揮動插幀放大核實扇骨手指零鬼影、0 重複凍結格；前景茶煙取 `F196–F285` 以 `18` 格餘弦 crossfade 組成 **`3.000s`／輪（`72` 格 × 10 輪）** 軟羽化遮罩（`720/720` 茶煙順向上飄、0 倒吸），雙層錯相 `lcm(60, 72) = 360` 格（`15.00s`），首尾回繞 MAD `2.854`、茶杯底 `y=1021px <= 1025px`，同步更新源自第 0 格、吻合「展開嘅黑金摺扇」讀屏描述之逐像素對齊靜態首幀圖；CSS、19/19 核准文案、`entry-intro-v26.mp4`、`seat-end-v26.jpg` 及播片互動邏輯零改動。

| 檔案 | 對應階段與來源說明 | 尺寸／時長 | 檔案體積 | SHA-256（前 16 碼） |
| --- | --- | --- | --- | --- |
| `assets/cover-tea-fan-loop.mp4` | 30.00 秒中等輕鬆節奏雙層錯相持續輕撥＋順向茶煙封面片（母片 `V5-Master12s-SitTeaFan.mp4` 主畫面 `F196–F218` 放緩 `60` 格×12＋茶煙 `F196–F285` 順向遮罩 `72` 格×10，720 格、H.264 High L3.1 `yuv420p`、無聲 `-an`、`faststart` `moov@32 < mdat@8043`） | 720 × 1280 ／ 30.00s | 4,011,014 bytes（3.83 MiB） | `582e4ce96a8bfb7c` |
| `assets/cover-tea-fan-poster.jpg` | 逐像素對齊靜態首幀／減少動態降級圖（源自新 `cover-tea-fan-loop.mp4` 第 0 格，`q=2`，RGB MAD `1.128/255`，展開黑金摺扇） | 720 × 1280 | 111,279 bytes（108.7 KB） | `5d818a09b60deadc` |

# 0.26.5｜11.00 秒「玄持續不斷輕撥摺扇＋茶煙 100% 順向上飄」雙層錯相封面（0 付費生成）

依視覺動效規格（`v0265-cover-fan-continuous/visual/cover-fan-continuous-spec.md`）進行單資產替換：徹底剷走 `v0.26.4` 收扇與九爺倒轉抬頭動作及茶煙倒吸破綻，採用雙層錯相獨立循環（主畫面 `V5-Master12s-SitTeaFan.mp4` `F196–F218` 44 格物理對稱純輕撥×6 ＋ 前景茶煙 `F196–F285` 66 格餘弦 crossfade 純順向上飄遮罩×4，共 `264` 格原生 24fps = `11.000s`，`264/264` 茶煙順向上飄、0 重複凍結格、0 插幀鬼影、首尾回繞 MAD `3.042`、茶杯底 `y=1021px <= 1025px`），並同步更新源自第 0 格、吻合「展開嘅黑金摺扇」讀屏描述之逐像素對齊靜態首幀圖；CSS、19/19 核准文案、`entry-intro-v26.mp4`、`seat-end-v26.jpg` 及播片互動邏輯零改動。

| 檔案 | 對應階段與來源說明 | 尺寸／時長 | 檔案體積 | SHA-256（前 16 碼） |
| --- | --- | --- | --- | --- |
| `assets/cover-tea-fan-loop.mp4` | 11.00 秒雙層錯相持續輕撥＋順向茶煙封面片（母片 `V5-Master12s-SitTeaFan.mp4` 主畫面 `F196–F218`×6＋茶煙 `F196–F285` 順向遮罩×4，264 格、H.264 High L3.1 `yuv420p`、無聲 `-an`、`faststart` `moov@32 < mdat@3503`） | 720 × 1280 ／ 11.00s | 2,080,491 bytes（1.98 MiB） | `910552ca87985444` |
| `assets/cover-tea-fan-poster.jpg` | 逐像素對齊靜態首幀／減少動態降級圖（源自新 `cover-tea-fan-loop.mp4` 第 0 格，`q=2`，RGB MAD `1.137/255`，展開黑金摺扇） | 720 × 1280 | 114,335 bytes（111.7 KB） | `4dd1b891c4b7cd5b` |

# 0.26.4｜11.50 秒單一大周期「玄撥扇」自然無縫長循環封面（0 付費生成）

依視覺動效規格（`v0264-cover-fan-long-loop/visual/cover-fan-long-spec.md`）進行單資產替換：徹底消除 `v0.26.2`/`v0.26.3` 4.67 秒 1.17s 短促重複感，由既有高清母片 `V5-Master12s-SitTeaFan.mp4` 坐定後半段（避開 `0–5.5s` 推茶杯段）編成單一大周期自然循環 `F186 → F282 → F144 → F185`（`276` 格原生 24fps 實拍格、`11.500s`、0 重複凍結格、0 插幀鬼影、首尾回繞 MAD `3.169 < max 3.772`、茶杯底 `y=1021px <= 1025px`），並同步更新源自第 0 格、吻合「展開嘅黑金摺扇」讀屏描述之逐像素對齊靜態首幀圖；CSS、19/19 核准文案、`entry-intro-v26.mp4`、`seat-end-v26.jpg` 及播片互動邏輯零改動。

| 檔案 | 對應階段與來源說明 | 尺寸／時長 | 檔案體積 | SHA-256（前 16 碼） |
| --- | --- | --- | --- | --- |
| `assets/cover-tea-fan-loop.mp4` | 11.50 秒單一大周期自然無縫撥扇封面片（母片 `V5-Master12s-SitTeaFan.mp4` `F186→F282→F144→F185`，276 格、H.264 High L3.1 `yuv420p`、無聲 `-an`、`faststart` `moov@32 < mdat@3527`） | 720 × 1280 ／ 11.50s | 2,024,554 bytes（1.93 MiB） | `4d871f5f1babbabe` |
| `assets/cover-tea-fan-poster.jpg` | 逐像素對齊靜態首幀／減少動態降級圖（源自新 `cover-tea-fan-loop.mp4` 第 0 格，`q=2`，RGB MAD `1.119/255`，展開黑金摺扇） | 720 × 1280 | 108,222 bytes（105.7 KB） | `430fafd25888c80b` |

# 0.26.2｜玄撥扇動態無縫循環封面＋逐像素對齊靜態降級首幀（0 付費生成）

依 Task B 視覺規格（`v0262-cover-fan-loop/visual/cover-fan-spec.md`）整合：保留 `v0.26.1` 全數 19/19 核准文案、30 秒原生粵語開場片 `assets/entry-intro-v26.mp4`、片尾定鏡 `assets/seat-end-v26.jpg`、四視窗封面等比縮放與短屏五題免捲佈局；將靜態封面 `cover-tea-invite.jpg` 升級為無聲自動無縫循環撥扇片 `assets/cover-tea-fan-loop.mp4`（`autoplay loop muted playsinline`，去端點重複來回循環 112 格，茶杯底 `y=1021 <= 1025`）與逐像素對齊首幀降級圖 `assets/cover-tea-fan-poster.jpg`（`prefers-reduced-motion: reduce` 不請求封面片、直接靜態呈現）。

| 檔案 | 對應階段與來源說明 | 尺寸／時長 | 檔案體積 | SHA-256（前 16 碼） |
| --- | --- | --- | --- | --- |
| `assets/cover-tea-fan-loop.mp4` | 無縫循環撥扇動態封面片（取自既有高清母片 `V5-Master12s-SitTeaFan.mp4` F186–F214 來回循環，H.264 High L3.1 `yuv420p`、無聲 `-an`、`faststart`） | 720 × 1280 ／ 4.67s | 807,196 bytes（788 KB） | `6e4c495081d88e6a` |
| `assets/cover-tea-fan-poster.jpg` | 逐像素對齊靜態首幀／減少動態降級圖（源自 `cover-tea-fan-loop.mp4` 第 0 格，0 跳畫） | 720 × 1280 | 110,591 bytes（108 KB） | `fcb7280eead8e84d` |

# 0.26.0｜玄叫人飲茶商業封面＋30 秒原生粵語內嵌字幕快開開場片＋百萬人級香港粵語文案

依 Stage 1A（`v026-cover-intro-update/visual/cover-design-spec.md`）與 Stage 1B（`v026-cover-intro-update/copy/cover-copy-spec.md`）規格整合：首頁封面停用舊 `tea-door-idle.mp4`，改以片尾「玄叫人飲茶」無字幕商業封面 `assets/cover-tea-invite.jpg` 配純 CSS 暖燈／茶煙微呼吸光暈（`prefers-reduced-motion: reduce` 嚴格靜態）；點擊「飲杯茶，開始睇盤」後播放 30.00 秒原生粵語配音連內嵌繁中字幕 Web 快開片 `assets/entry-intro-v26.mp4`（停用舊 `#entry-voice`、`temple-street-entry-voice.m4a` 及 DOM `#beat-caption` 疊字層，由 `video.muted` 動態接線 `聲音：開／聲音：關`）；播完或點擊「直接睇盤」後以片尾 F719 無字幕定鏡 `assets/seat-end-v26.jpg` 無縫接入 `#consult` 選題頁（停用舊 `tea-seat-idle.mp4`）。

| 檔案 | 對應階段與來源說明 | 尺寸／時長 | 檔案體積 | SHA-256（前 16 碼） |
| --- | --- | --- | --- | --- |
| `assets/cover-tea-invite.jpg` | 新版商業封面主圖（玄坐茶枱左微笑邀茶、九爺右坐木凳佩綠玉墜、前景冒煙青花茶杯，0 字幕殘留） | 720 × 1280 | 183,010 bytes（179 KB） | `0249c95f4f601b2d` |
| `assets/entry-intro-v26.mp4` | Web 快開 30 秒開場片（H.264 High `yuv420p`＋48kHz AAC 粵語立體聲＋內嵌繁中字幕，`faststart`） | 720 × 1280 ／ 30.00s | 6,140,649 bytes（5.86 MB） | `e0380ba154001337` |
| `assets/entry-intro-v26-poster.jpg` | 開場片第 0 格（雨夜街市「玄與九爺／紫微斗數」招牌）靜態海報 | 720 × 1280 | 190,888 bytes（186 KB） | `c7804807599b9e7a` |
| `assets/seat-end-v26.jpg` | 開場片尾 F719 無字幕定鏡，播完或跳過後無縫接 `#consult` | 720 × 1280 | 147,518 bytes（144 KB） | `4bc9bc0490dc2c87` |

# 0.23.0｜v2 純香港廟街 24.00 秒無縫進店母片＋慢女聲音軌＋5 角度兩層 RPG 開場（填名打後零改動）

依用戶指令保留第一版 01 號門口首頁（`tea-door-idle.mp4`、`tea-door.jpg`）並徹底剷走舊白牆黑瓦古巷及中間重播門口，換入經 Lead 抽幀覆核之 v2 純香港廟街無縫進店三件組（來源目錄 `v023-rpg-assets/`，對應字幕時間軸 `temple-street-entry-v2-subtitles.json`，SHA-256 前 16 碼 `2643704f2f9fb948`），24.00 秒無聲母片（Google Flow Omni 1.2 Flash 補拍純廟街前段 24 點數＋既有廟街橫巷＋純室內穿茶煙行近玄與九爺，尾幀精準對齊 `tea-seat.jpg`）與 24.00 秒 `zh-HK-HiuGaaiNeural` 疲憊慢女聲（`rate -4%`、`pitch -2Hz`，無沙聲 4 階濾波夜雨）100% 等長對齊，並於 `TEAROOM_ENTRY_BEATS` 逐字同步 4 句起止時間（`0.35–5.786s`、`6.136–11.964s`、`12.314–17.726s`、`18.076–23.231s`）與雙行顯示；落座後改為 5 角度 × 兩層 RPG 分支對話樹（規格來源 `v023-rpg-spec/rpg-dialogue-spec.json`），填名頁 `showAlias()` 打後零改動。

| 檔案 | 對應階段與來源說明 | 尺寸／時長 | 檔案體積 | SHA-256（前 16 碼） |
| --- | --- | --- | --- | --- |
| `assets/temple-street-entry.mp4` | v2 純香港廟街無縫進店母片（來源 `temple-street-entry-v2.mp4`：純廟街雨夜慢步→暖燈橫巷雕花木門→純室內穿茶煙行近玄與九爺，無聲 faststart） | 720 × 1280 ／ 24.00s | 4,534,569 bytes（4.32 MB） | `69c1d585bfe032b9` |
| `assets/temple-street-entry.jpg` | v2 廟街首幀靜態海報（來源 `temple-street-entry-v2.jpg`，供首載與 `prefers-reduced-motion: reduce` 降級） | 720 × 1280 | 101,518 bytes（99 KB） | `8b42f23357319a6e` |
| `assets/temple-street-entry-voice.m4a` | v2 疲憊慢女聲＋無沙聲雨夜腳步獨立音軌（來源 `temple-street-entry-v2-voice.m4a`，AAC 48 kHz 雙聲道） | 24.00s | 390,217 bytes（381 KB） | `7f1664916d939034` |

# 0.22.3｜原生 24fps 12.25 秒加長推門入場片（用戶拍板版本 2／版本 B｜茶煙引路・穿霧見玄）＋四段「心聲」心理對白

依用戶拍板選用第 2 個加長版本（版本 B｜茶煙引路・穿霧見玄），免費（0 額外扣分）將 `assets/tea-entry-walkin.mp4` 換入 12.25 秒原生 24fps 純淨無字網頁母片（`entry-demos-v3/entry-long-B-goldmist-raw.mp4`，重用前 4.25s 雨巷推門並無縫續拍 8.00s 穿霧行近茶几，720 × 1280、24fps、H.264、無聲 faststart）；取消 `v0.22.2` 前端 0.72× 慢放改回 `1.0×` 原生順播，對齊 12.25 秒四段「心聲」時間軸並於 `11.6s` 主動淡出留白接玄開場白。01 號封面（`tea-door-idle.mp4`、`tea-door.jpg`）、落座片（`tea-seat-idle.mp4`、`tea-seat.jpg`）及方向 A 起卦片（`tea-ritual-ink.mp4`）零改動。

| 檔案 | 對應階段與來源說明 | 尺寸／時長 | 檔案體積 | SHA-256（前 16 碼） |
| --- | --- | --- | --- | --- |
| `assets/tea-entry-walkin.mp4` | 推門入室長鏡頭 v0.22.3（用戶拍板版本 2／版本 B Take 1：0–4.25s 雨巷推門＋4.25–12.25s 暖金茶煙引路穿霧走近玄與九爺，尾幀精準對齊 `tea-seat.jpg`） | 720 × 1280 ／ 12.25s | 3,230,774 bytes（3.08 MB） | `e2dda09b4d3f6b51` |

# 0.22.1｜單資產換裝：用戶拍板「版本 3（版本 C｜流金茶煙迎客・推門引座）」入場片

依用戶明確拍板保留現有 01 號門口待機片（`assets/tea-door-idle.mp4`）與首幀海報（`assets/tea-door.jpg`）作開頁封面（零改動），免費（0 額外扣分）將入場動畫 `assets/tea-entry-walkin.mp4` 換入版本 C 純淨無字網頁母片（`entry-demos-v2/entry-v3v1-C-goldmist-raw.mp4`，Google Flow Omni 1.2 Flash Take 2，720 × 1280、24fps、8.00s、H.264、無聲 faststart）；`tea-door-idle.mp4`、`tea-door.jpg`、`tea-seat-idle.mp4`、`tea-seat.jpg`、`tea-ritual-ink.mp4` 及所有互動／安全邏輯維持零改動。

| 檔案 | 對應階段與來源說明 | 尺寸／時長 | 檔案體積 | SHA-256（前 16 碼） |
| --- | --- | --- | --- | --- |
| `assets/tea-entry-walkin.mp4` | 推門入室過渡 v0.22.1（用戶拍板版本 3／版本 C Take 2：雨夜九巷古門行近→第一身伸手推銅環木門→流金茶煙迎客步入茶室，尾幀精準對齊 `tea-seat.jpg`） | 720 × 1280 ／ 8.00s | 2,320,942 bytes（2.21 MB） | `0c7ed84ce9b58a6a` |

# 0.22.0｜中式電影感起卦過渡動畫（方向 A：水墨流金・古銅羅盤）

依用戶拍板選用方向 A（水墨流金・古銅羅盤），將填完生辰提問後原 1.2 秒靜態 SVG 轉盤升級為 8.00 秒雙主角同框中式起卦實拍過渡片（`assets/tea-ritual-ink.mp4`，Google Flow Omni 1.2 Flash Take 1，720 × 1280、24fps、無聲 faststart），於底部木茶几安全區疊加本機即時實算紫微命盤 3 句中式朱砂短語、`1.8s` 淡入「直接入卷 ›」跳過掣與「命盤已成 · 開卷」朱砂方印；保留系統減少動態（`prefers-reduced-motion: reduce`）與安全邊界提問即時降級，不改動既有人口、入場與落座三片及防遮臉表單版面。

| 檔案 | 對應階段與來源說明 | 尺寸／時長 | 檔案體積 | SHA-256（前 16 碼） |
| --- | --- | --- | --- | --- |
| `assets/tea-ritual-ink.mp4` | 排盤起卦過渡 v0.22.0（用戶指定方向 A Take 1：玄收扇落手、茶煙化水墨金線托起古銅紫微羅盤、九爺轉頭凝望玉墜發光） | 720 × 1280 ／ 8.00s | 1,904,779 bytes（1.82 MB） | `edd91032a22b001c` |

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
- 玄及摺扇：`character_design/玄_角色設定圖_v2.png`
- 九爺毛色、輪廓及綠玉：`character_design/九爺_灰狐角色設定圖_v2.png`
- 雙主角及維港場景參照：`original-scene-sequence-20261116/assets/mobile-reference.png`

封面參照雙角色及場景；海旁橫插參照封面及九爺設定，摺扇橫插參照封面及玄設定。重新繪製，非實景攝影。
本輪 PNG 母圖批次代號 `generated_images/01a1eab0-5879-7791-b4a3-68f46ec7c890/`：
- 封面：call_fc08281f169d41c7a25968ad2c1854c7.png
- 海旁：call_9cf6c52ce20f419db882fcd76c8bfdb3.png
- 摺扇：call_84a2c89d888f41e9af06944b9a3dc029.png

三幅 WebP 已解碼回讀並檢視縮圖；未驗匯入長頁後的實際疊字或真機顯示。
