<div align="center">

<img src="public/favicon.svg" width="64" height="64" alt="DeskFlow" />

# DeskFlow

**高颜值、零数据库、开箱即用的玻璃拟态自托管个人工作台**

多分页启动器 · 9 套 WebGL 动态壁纸 · 农历休班日历 · 待办与四列看板 · 多机资源监控 · Webhook 消息中心

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-22+-339933.svg)](https://nodejs.org)
[![Docker](https://img.shields.io/badge/Docker-Ready-2496ED.svg)](docker-compose.yml)
[![Zero DB](https://img.shields.io/badge/Storage-Local%20JSON-6366f1.svg)](#快速部署)

</div>

---

<p align="center">
  <img src="docs/screenshots/hero-dashboard.png" alt="DeskFlow 深色单屏总控台" width="100%" />
</p>

## 为什么选择 DeskFlow

把每天最常用的**导航启动器、日程待办、多机监控、系统消息通知**收进同一块毛玻璃桌面——无需配置数据库，单容器一分钟跑起来，打开浏览器即可掌控全局。

- **视觉与动态壁纸引擎**：内置精选静态壁纸、**9 套实时 WebGL/Canvas 动态场景**、渐变纯色及自定义图片/视频上传；支持模糊与亮度微调、收藏/隐藏、定时轮换、背景明暗自适应与沉浸顶栏。
- **丝滑分页与缩略图总览**：支持无限分页与自由排序；悬停底部胶囊即展开 **macOS/iOS 风格实时缩略图条**，所见即所得切页与一键新建。
- **磨砂文件夹与智能书签**：拖拽归类生成磨砂文件夹；添加书签自动抓取高清图标，支持自定义图标、**服务可达性绿点巡检**，并支持 **Chrome 书签一键导入**。
- **多引擎聚合搜索**：集成 Google / 百度 / 必应 / 搜狗及自定义引擎，输入实时联想并同步秒搜本地书签、待办与分页。
- **农历节假日日历与日程**：自带农历、二十四节气、法定节假日「休 / 班」角标、悬浮日程预览与本地日程新建编辑。
- **待办与四列拖拽看板**：提供「全部 / 今天 / 明天 / 7 天 / 30 天」视图、优先级、定时提醒、逾期一键顺延、**四列拖拽看板**与历史完成检索。
- **多设备实时状态监控**：一站查看本机与远程 **Linux / macOS / Windows（SSH）** 节点的 CPU、内存与磁盘占用，支持手动刷新与关联运维入口。
- **悬浮消息中心与外部推送**：圆角抽屉按来源分组聚合、未读计数、Markdown 排版与附件展示；自带 **HTTP Webhook & CLI**，轻松接入 CI/CD、备份与监控告警（支持可选 Web Push）。
- **全端自适应与可选锁屏**：桌面宽屏与笔记本主屏自适应单屏排布；手机端专属**「今日速览」**速查栏；配置密码即可启用登录锁屏，留空则免密直进。
- **极致轻量架构**：React 19 + TypeScript 前端，后端基于**零外部框架原生 Node.js** 与本地 JSON 持久化，无数据库运维负担。

---

## 全场景界面预览

### 浅色通透模式 & 实时动态壁纸引擎

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/light-mode.png" alt="浅色模式总控台" />
      <p align="center"><b>浅色通透模式</b><br /><sub>自动适配背景明暗对比度，明亮壁纸下文字与卡片依旧清晰克制</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/settings-wallpaper.png" alt="壁纸与外观设置" />
      <p align="center"><b>实时壁纸引擎</b><br /><sub>静态 / 9 套 WebGL 动态 / 渐变纯色 / 自定义上传，支持模糊、亮度与收藏隐藏</sub></p>
    </td>
  </tr>
</table>

### 悬浮缩略图切页 & 磨砂文件夹整理

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/page-overview.png" alt="悬浮缩略图切页" />
      <p align="center"><b>悬停缩略图切页</b><br /><sub>鼠标轻触底部胶囊展开全部页面缩略卡，秒速定位并支持快速新建分页</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/folder-popup.png" alt="磨砂文件夹浮层" />
      <p align="center"><b>磨砂文件夹与在线巡检</b><br /><sub>卡片拖入即成组，弹窗原地编辑；右上角绿点实时提示自托管服务在线状态</sub></p>
    </td>
  </tr>
</table>

### 多引擎聚合搜索 & 农历日程弹窗

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/search-engines.png" alt="多搜索引擎切换" />
      <p align="center"><b>多引擎聚合搜索</b><br /><sub>一键切换主流或自定义引擎，同时支持在线搜索联想与本地书签/待办直达</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/calendar-agenda.png" alt="单日日程与待办弹窗" />
      <p align="center"><b>农历日历与日程管理</b><br /><sub>完整展示农历、节气与休班角标，点选日期统一查看并新建日程与当日待办</sub></p>
    </td>
  </tr>
</table>

### 四列任务看板 & 悬浮消息抽屉

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/kanban-board.png" alt="四列拖拽任务看板" />
      <p align="center"><b>四列拖拽看板</b><br /><sub>待办 / 进行中 / 暂停中 / 已完成自由拖转，顶部回车速记并支持逾期一键顺延</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/message-drawer.png" alt="悬浮消息中心抽屉" />
      <p align="center"><b>悬浮消息抽屉与 Webhook</b><br /><sub>按来源分组聚合 CI/CD、备份与巡检告警，支持 Markdown、附件与一键已读</sub></p>
    </td>
  </tr>
</table>

### 移动端专属「今日速览」体验

<p align="center">
  <img src="docs/screenshots/mobile-view.png" alt="移动端今日速览与单列工作台" width="320" />
</p>
<p align="center"><sub>手机访问自动切换精简顶部与「今日速览」条，单手查看待办、日历、设备与常用入口</sub></p>

---

## 快速部署

### 方式一：Docker Compose（推荐）

```bash
git clone https://github.com/240344520/deskflow.git
cd deskflow
cp .env.example .env
docker compose up -d
```

打开 `http://localhost:3800` 即可使用。首次启动会自动生成示例分页与小组件，所有数据持久化在 `./data`。

### 方式二：本地 Node.js 运行

要求 Node.js 22+：

```bash
git clone https://github.com/240344520/deskflow.git
cd deskflow
npm install
npm run build
npm start
```

开发调试（前后端热更新联调）：

```bash
npm run dev
```

---

## 常用配置

环境变量（`.env`）：

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `PORT` | `3800` | 服务监听端口 |
| `DESKFLOW_DATA` | `./data` | 持久化数据目录（偏好、书签、消息、上传壁纸、设备配置） |
| `DESKFLOW_PASSWORD` | 空 | 访问密码；留空免密直进，设置后启用登录锁屏与 HttpOnly Cookie 会话 |
| `DESKFLOW_WEBHOOK_TOKEN` | 空 | 消息推送接口 `POST /api/workbench/messages/publish` 的 Bearer Token |
| `DESKFLOW_HEALTH_CHECK` | `1` | 书签服务可达性绿点检测开关（`0` 关闭） |
| `PUBLIC_ORIGIN` | `http://localhost:3800` | 公网访问地址（用于 HTTPS 场景下的 Web Push 通知跳转） |

### 多设备状态监控

复制 `config/devices.example.json` 到 `data/devices.json` 并按需填写节点：

```json
[
  { "id": "local-host", "name": "Local Server", "type": "local", "diskPath": "/" },
  { "id": "home-nas", "name": "Home NAS", "type": "ssh-linux", "host": "nas.example.lan", "diskPath": "/volume1" },
  { "id": "mac-studio", "name": "Mac Studio", "type": "ssh-macos", "host": "mac.example.lan" },
  { "id": "win-pc", "name": "Desktop PC", "type": "ssh-windows", "host": "pc.example.lan" }
]
```

> 远程节点通过免密 SSH 采样；Docker 部署时取消 `docker-compose.yml` 中 `~/.ssh:/root/.ssh:ro` 注释即可。未配置时默认监控宿主机。

### 推送消息到工作台

通过 HTTP Webhook 接入 CI/CD、定时脚本或监控告警：

```bash
curl -X POST http://localhost:3800/api/workbench/messages/publish \
  -H "Authorization: Bearer YOUR_WEBHOOK_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "source": "GitHub Actions",
    "title": "Release v1.0.0 构建成功",
    "kind": "report",
    "text": "全部测试已通过，容器镜像已推送完成。"
  }'
```

或直接通过内置 CLI 推送：

```bash
echo "夜间快照备份完成，共 4.2 GB。" | node scripts/notify.mjs \
  --url http://localhost:3800 \
  --token YOUR_WEBHOOK_TOKEN \
  --source "Backup Bot" \
  --title "备份完成"
```

---

## 目录结构

```text
deskflow/
├── src/                  # React 19 + TypeScript 前端与 WebGL 动态壁纸引擎
├── server/               # 零外部框架原生 Node.js HTTP 服务与本地 JSON 存储
├── scripts/notify.mjs    # 命令行消息推送脚本
├── config/               # 多设备监控配置示例
├── docs/screenshots/     # README 全场景界面预览图
├── Dockerfile            # 多阶段轻量镜像构建
└── docker-compose.yml    # 一键容器编排
```

## License

[MIT](LICENSE)
