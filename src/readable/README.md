# src/readable

helm-bundle.js 是由上線主檔 assets/4-helm-board-native-start-name-v11.js 用 Prettier 還原的可讀副本（71k 行），只供閱讀與 diff，沒有任何頁面載入它。上線檔仍是唯一事實來源；每次改完上線檔後，重跑以下指令同步：

    prettier --no-config assets/4-helm-board-native-start-name-v11.js > src/readable/helm-bundle.js

後續要修改 UI/邏輯時：先在這份可讀檔定位，再對上線檔做最小修改（或由它產生 patch），並跑 tests/smoke 把關。
