# emotion

一個可直接部署到 GitHub Pages 的靜態情緒人臉辨識遊戲。

## 功能
- 即時開啟鏡頭並辨識人臉
- 顯示七種表情的百分比
- 提供表情辨識答案與猜測比對
- 推送到 `main` 分支後，透過 GitHub Actions 自動部署到 Pages

## 本地預覽
1. 在專案根目錄執行：
   ```bash
   python3 -m http.server 8000
   ```
2. 開啟瀏覽器訪問：
   - http://localhost:8000

## Pages 部署
1. 在 GitHub 的 Repository Settings → Pages 中，將 Source 設定為 "GitHub Actions"
2. 每次推送到 `main` 分支後，`.github/workflows/deploy-pages.yml` 會自動打包並部署

## 注意事項
- 首次使用時需要允許瀏覽器存取攝影機權限
- 需使用支援 `getUserMedia()` 的瀏覽器（Chrome、Edge、Safari 近版本）