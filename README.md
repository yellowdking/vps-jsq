# 🐔 VPS 剩余价值计算器 (vps-jsq)

轻量极简的 VPS 剩余价值与拼车分摊计算器，支持多台打包估值、首购/续费双价格、三方交易费用、12 币种（含 `USDT`）实时汇率、6 套同构矢量卡片 PNG/SVG 导出及每日自动更新 `/card.svg` 外链，开箱即用 **Docker 3000 端口**部署。

## ✨ 核心特性

- **估值与拼车双模式**：支持单台/多台（最高 20 台）打包估值、首购与续费不同价分段摊销、按日期/按剩余天数/精确到时分互转、售价/溢价正反推、附带余额/Push 费/中介费三方分摊，以及零误差拼车分摊（均摊 / 按份额流量）。
- **同构矢量卡片 & 动态外链**：内置 6 套纯矢量卡片主题（暗金 / 白票 / 终端 / 琥珀 / 冰川 / 海报），前端 3x 高清 PNG/SVG 导出与复制；服务端 `/card.svg` 支持论坛 `[img]` / Markdown 每日自动按北京时间更新剩余天数与价值。
- **12 币种实时汇率**：支持 CNY / USD / USDT / EUR / GBP / HKD / JPY / SGD / AUD / CAD / TWD / KRW，服务端同源内存缓存 + 客户端多源容错，支持搜索与自定义汇率。
- **轻量无状态容器**：基于 `node:22-alpine` 零运行时第三方依赖单进程服务（非 root 运行），监听 **3000** 端口，内置内存预压缩静态资源与 `/healthz` 健康检查。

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
