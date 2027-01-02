# 玄與九爺 v0.31.2 — 還原
在空白目錄解開本次備份（以下從倉庫根目錄開始）。既有測試按相對路徑讀取倉庫外對白規格，先將隨附檔放在倉庫旁，勿覆蓋其他版本。Node 24，無需安裝套件。

    mkdir -p ../v024-comic-rpg
    cp -n docs/restore-v0.31.2/comic-rpg-dialogue-spec.json ../v024-comic-rpg/
    cmp docs/restore-v0.31.2/comic-rpg-dialogue-spec.json ../v024-comic-rpg/comic-rpg-dialogue-spec.json
    cd project
    npm run build
    git diff --exit-code -- release-manifest.json
    npm test

重建會產生 public-preview/（15 檔）及離線 index.html。清單應與備份完全相同。以上步驟不發布網站。
