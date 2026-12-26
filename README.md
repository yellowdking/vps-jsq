# 🐔 VPS 剩余价值计算器 (vps-jsq)

macOS 磨砂玻璃极简风格的 VPS 剩余价值与拼车分摊计算器，配备 **704×380 横版动效 SVG 分享卡片**（支持每日自动更新与快照切换）、2x WebP 导出、12 币种（含 `USDT`）实时汇率，开箱即用 **Docker 3000 端口**部署。

## ✨ 核心特性

- **极简磨砂玻璃主界面**：深/浅双主题中心渐隐网格底纹、6 周期独立轻描边配色、68px 发光大数字点击即复制，溢价 / 总价双向联动直填。
- **按需展开的强力内核**：默认单台极简零干扰，需要时一键展开多台打包（最高 20 台）、首购/续费不同价、备注与配置标签、附带余额 / Push / 中介费三方分摊，以及独立拼车分摊模式。
- **704×380 横版动效 SVG 卡片**：深/浅双色纯 CSS 动效（金额金属扫光、沙漏翻转、进度条流光与百分比计数），支持 **每日自动更新（UTC+8）** 或锁定快照，一键复制 Markdown / BBCode / SVG 外链（复制后快捷打开）、复制图片或下载 2x WebP。
- **12 币种实时汇率 & 极速首屏**：支持 CNY / USD / USDT / EUR / GBP / HKD / JPY / SGD / AUD / CAD / TWD / KRW，服务端同源 `/api/rates` 聚合缓存 + 客户端多源容错；构建时内联首屏资源并预压缩（Brotli / Gzip）。

## 🚀 Docker 部署（端口 3000）

```bash
docker run -d \
  --name vps-jsq \
  -p 3000:3000 \
  --restart unless-stopped \
  bbplin/vps-jsq:latest
```

或使用 Compose：

```bash
docker compose up -d
```

## 🛠️ 本地开发与测试

```bash
npm install
npm test
npm run dev
npm run build
npm start
```

## 📝 许可证

MIT License（原作者：[XiaoGe](https://www.xiaoge.org/)）
