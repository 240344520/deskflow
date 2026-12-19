<div align="center">

<img src="public/favicon.svg" width="64" height="64" alt="DeskFlow" />

# DeskFlow

**玻璃拟态自托管个人工作台**

多分页启动器 · 动态 WebGL 壁纸 · 农历节假日日历 · 待办与四列看板 · 多机资源监控 · Webhook 消息中心

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-22+-339933.svg)](https://nodejs.org)
[![Docker](https://img.shields.io/badge/Docker-Ready-2496ED.svg)](docker-compose.yml)

</div>

---

<p align="center">
  <img src="docs/screenshots/hero-dashboard.png" alt="DeskFlow 主工作台" width="100%" />
</p>

## 核心能力

| 模块 | 说明 |
| --- | --- |
| **多分页与文件夹** | 自由增删分页、悬浮缩略图切页、拖拽排序、文件夹折叠与拖入/拖出、自动抓取网站图标、Chrome 书签导入 |
| **动态壁纸与视觉引擎** | 内置静态与 9 套实时 WebGL/Canvas 动态壁纸、纯色/渐变调色板、自定义图片/视频上传、自适应对比度、深浅色与沉浸顶栏 |
| **多引擎聚合搜索** | 集成 Google / 百度 / Bing / 搜狗及自定义搜索引擎，输入实时联想并同步检索本地书签、待办与分页 |
| **日历与日程** | 农历、二十四节气、法定节假日（休/班）角标、悬浮日程预览、新建与编辑本地日程 |
| **待办与四列看板** | 全部/今天/明天/7 天/30 天视图、优先级、定时提醒、逾期一键顺延、四列拖拽看板（待办/进行中/暂停中/已完成） |
| **多设备状态监控** | 实时展示本机及远程 Linux / macOS / Windows（SSH）节点的 CPU、内存与磁盘占用，支持一键刷新 |
| **悬浮消息抽屉与推送** | 分组聚合通知、未读计数、Markdown 正文与附件、CLI / HTTP Webhook 推送接口，支持可选 Web Push |
| **多端自适应** | 桌面宽屏、笔记本主屏单屏无滚动排布、移动端专属「今日简报」与独立抽屉交互 |

## 界面预览

<table>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/settings-wallpaper.png" alt="壁纸与外观设置" />
      <p align="center"><sub>壁纸与外观设置（动态 WebGL / 静态 / 颜色 / 自定义）</sub></p>
    </td>
    <td width="50%">
      <img src="docs/screenshots/kanban-board.png" alt="四列任务看板" />
      <p align="center"><sub>四列拖拽任务看板与快速录入</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/message-drawer.png" alt="工作台消息抽屉" />
      <p align="center"><sub>悬浮圆角消息抽屉与 Webhook 告警通知</sub></p>
    </td>
    <td width="50%">
      <img src="docs/screenshots/hero-dashboard.png" alt="单屏总控台" />
      <p align="center"><sub>7 列单屏总控台（日历 / 待办 / 书签 / 设备监控）</sub></p>
    </td>
  </tr>
</table>

## 快速部署

### 方式一：Docker Compose（推荐）

```bash
git clone https://github.com/240344520/deskflow.git
cd deskflow
cp .env.example .env
docker compose up -d
```

启动后访问 `http://localhost:3800`，首次启动会自动初始化示例分页与小组件，所有持久化数据保存在 `./data`。

### 方式二：本地 Node.js 运行

要求 Node.js 22+：

```bash
git clone https://github.com/240344520/deskflow.git
cd deskflow
npm install
npm run build
npm start
```

开发模式（前端热更新 + 后端 API 联调）：

```bash
npm run dev
```

## 常用配置

环境变量（`.env`）：

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `PORT` | `3800` | 服务监听端口 |
| `DESKFLOW_DATA` | `./data` | 持久化数据目录（偏好、书签、消息、上传壁纸、设备配置） |
| `DESKFLOW_PASSWORD` | 空 | 访问密码；留空为免密直进，设置后启用登录锁屏与 HttpOnly Cookie 会话 |
| `DESKFLOW_WEBHOOK_TOKEN` | 空 | 消息推送接口 `POST /api/workbench/messages/publish` 的 Bearer Token |
| `DESKFLOW_HEALTH_CHECK` | `1` | 是否开启书签服务可达性绿点检测（`0` 关闭） |
| `PUBLIC_ORIGIN` | `http://localhost:3800` | 公网访问地址（用于 HTTPS 场景下的 Web Push 跳转） |

### 配置多设备监控

将 `config/devices.example.json` 复制到 `data/devices.json` 并按需修改：

```json
[
  { "id": "local-host", "name": "Local Server", "type": "local", "diskPath": "/" },
  { "id": "home-nas", "name": "Home NAS", "type": "ssh-linux", "host": "nas.example.lan", "diskPath": "/volume1" },
  { "id": "mac-studio", "name": "Mac Studio", "type": "ssh-macos", "host": "mac.example.lan" },
  { "id": "win-pc", "name": "Desktop PC", "type": "ssh-windows", "host": "pc.example.lan" }
]
```

> 远程节点通过免密 SSH 采样；Docker 部署时取消 `docker-compose.yml` 中 `~/.ssh:/root/.ssh:ro` 的注释即可生效。未创建 `data/devices.json` 时默认监控当前宿主机。

### 推送消息到工作台

通过 HTTP Webhook（支持接入 CI/CD、监控脚本、自动化任务）：

```bash
curl -X POST http://localhost:3800/api/workbench/messages/publish \
  -H "Authorization: Bearer YOUR_WEBHOOK_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "source": "GitHub Actions",
    "title": "Release v1.0.0 构建成功",
    "kind": "report",
    "text": "全部测试已通过，镜像已推送完成。"
  }'
```

或使用内置 CLI：

```bash
echo "夜间快照备份完成，共 4.2 GB。" | node scripts/notify.mjs \
  --url http://localhost:3800 \
  --token YOUR_WEBHOOK_TOKEN \
  --source "Backup Bot" \
  --title "备份完成"
```

## 目录结构

```text
deskflow/
├── src/                  # React 19 + TypeScript 前端与 WebGL 壁纸引擎
├── server/               # 零框架原生 Node.js HTTP 服务与持久化模块
├── scripts/notify.mjs    # 命令行消息推送工具
├── config/               # 设备监控配置模板
├── Dockerfile            # 多阶段生产镜像构建
└── docker-compose.yml    # 一键编排部署
```

## License

[MIT](LICENSE)
