// Client-side zero-backend Demo Mode for DeskFlow (activated via ?demo=1, VITE_DEMO_MODE=true, or static-host fallback).
// All edits (layout, tasks, notes, bookmarks, wallpapers) persist locally in localStorage.

const DEMO_PREFS_KEY = 'deskflow_demo_prefs_v2';

let installed = false;

export function isDemoRequested(): boolean {
  if (typeof window === 'undefined') return false;
  if (import.meta.env.VITE_DEMO_MODE === 'true') return true;
  const params = new URLSearchParams(window.location.search);
  return params.get('demo') === '1' || params.get('demo') === 'true';
}

function defaultDemoPreferences() {
  const now = Date.now();
  const today = new Date(now - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const tomorrow = new Date(now + 86400000 - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  return {
    appearance: {
      wallpaper: 'tide',
      scene: 'tide',
      blur: 0,
      brightness: 100,
      opacity: 72,
      radius: 18,
      gap: 14,
      columns: 6,
      seconds: false,
      glow: true,
    },
    layout: {
      groups: ['常用', '开发', '效率'],
      widgets: [
        { id: 'widget-tasks-demo', group: '常用', kind: '待办' },
        { id: 'widget-cal-demo', group: '常用', kind: '日历' },
        { id: 'widget-weather-demo', group: '常用', kind: '天气' },
        { id: 'widget-note-demo', group: '常用', kind: '便签' },
        { id: 'widget-countdown-demo', group: '常用', kind: '倒数日' },
        { id: 'widget-msg-demo', group: '常用', kind: '消息' },
      ],
      sizes: {
        'widget-tasks-demo': '2x3',
        'widget-cal-demo': '2x3',
        'widget-weather-demo': '2x2',
        'widget-note-demo': '2x2',
        'widget-countdown-demo': '2x2',
        'widget-msg-demo': '2x1',
      },
      bookmarks: [
        { id: 'bm-github', group: '开发', title: 'GitHub', url: 'https://github.com', description: 'Code hosting & collaboration' },
        { id: 'bm-mdn', group: '开发', title: 'MDN Web Docs', url: 'https://developer.mozilla.org', description: 'Web standards reference' },
        { id: 'bm-vercel', group: '开发', title: 'Vercel', url: 'https://vercel.com', description: 'Frontend cloud platform' },
        { id: 'bm-figma', group: '效率', title: 'Figma', url: 'https://www.figma.com', description: 'Collaborative interface design' },
        { id: 'bm-linear', group: '效率', title: 'Linear', url: 'https://linear.app', description: 'Issue tracking & planning' },
        { id: 'bm-notion', group: '效率', title: 'Notion', url: 'https://www.notion.so', description: 'Connected workspace & docs' },
      ],
      folders: [],
      aliases: { 'bm-github': 'gh', 'bm-figma': 'fg' },
      pins: ['bm-github', 'bm-figma', 'bm-linear'],
    },
    desk: {
      city: '上海',
      note: '欢迎体验 **DeskFlow** 零后端演示模式！点下方「预览」可直接勾选清单：\n\n- [ ] 双击顶部时钟开启全屏番茄专注（含柔雨白噪音）\n- [ ] 按 `?` 查看全部工作台快捷键\n- [ ] 按 `Cmd/Ctrl + K` 试用拼音全局快启\n- [x] 打开 DeskFlow 在线演示站',
      notes: [
        {
          id: 'note-welcome',
          text: '欢迎体验 **DeskFlow** 零后端演示模式！点下方「预览」可直接勾选清单：\n\n- [ ] 双击顶部时钟开启全屏番茄专注（含柔雨白噪音）\n- [ ] 按 `?` 查看全部工作台快捷键\n- [ ] 按 `Cmd/Ctrl + K` 试用拼音全局快启\n- [x] 打开 DeskFlow 在线演示站',
          updatedAt: now,
        },
        {
          id: 'note-ideas',
          text: '产品灵感草稿：\n- [ ] 支持自定义主题配色\n- [ ] 导出配置 JSON 跨设备迁移',
          updatedAt: now - 3600000,
        },
      ],
      countdowns: [
        { id: 'cd-newyear', title: '2027 新年倒计时', date: '2027-01-01' },
        { id: 'cd-q1', title: 'Q1 版本里程碑', date: '2027-03-31' },
      ],
      tasks: [
        { id: 'demo-task-1', text: '体验四列拖拽看板与优先级星标', date: today, priority: 1, done: false },
        { id: 'demo-task-2', text: '试试粘贴含日期的通知自动提取提醒时间', remindAt: now + 2 * 3600000, done: false },
        { id: 'demo-task-3', text: '按 Cmd/Ctrl + K 体验拼音与首字母秒搜', date: tomorrow, done: false },
        { id: 'demo-task-4', text: '拖入任意浏览器网址一键收藏', date: today, done: true },
      ],
      digest: true,
      alerts: false,
    },
  };
}

function readDemoPrefs() {
  try {
    const raw = window.localStorage.getItem(DEMO_PREFS_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore storage errors
  }
  return defaultDemoPreferences();
}

function writeDemoPrefs(next: unknown) {
  try {
    window.localStorage.setItem(DEMO_PREFS_KEY, JSON.stringify(next));
  } catch {
    // ignore quota errors
  }
}

function demoMessages() {
  const now = Date.now();
  return [
    {
      id: `${now}-aaaaaaaaaaaaaaaaaaaaaaaa`,
      source: 'DeskFlow',
      kind: 'report',
      title: '欢迎体验零后端交互演示模式',
      text: '当前运行在浏览器本地演示模式下，无需部署后端即可体验自由网格、小组件、动态壁纸、日历与待办看板；所有修改会自动保存在当前浏览器的 localStorage 中。',
      createdAt: new Date(now).toISOString(),
      unread: true,
      attachments: [],
    },
    {
      id: `${now - 1800000}-bbbbbbbbbbbbbbbbbbbbbbbb`,
      source: 'Webhook',
      kind: 'info',
      title: '构建部署完成 · production',
      text: 'CI/CD 流水线已通过全部单测并完成静态产物发布，耗时 28 秒。',
      createdAt: new Date(now - 1800000).toISOString(),
      unread: false,
      attachments: [],
    },
  ];
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
}

export function installDemoMode(): void {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  document.documentElement.dataset.deskflowDemo = '1';

  const realFetch = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const rawUrl = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    let parsed: URL;
    try {
      parsed = new URL(rawUrl, window.location.origin);
    } catch {
      return realFetch(input, init);
    }
    if (parsed.origin !== window.location.origin || !parsed.pathname.startsWith('/api/')) {
      return realFetch(input, init);
    }

    const method = (init?.method || (input instanceof Request ? input.method : 'GET')).toUpperCase();
    const path = parsed.pathname;

    if (path === '/api/auth/session') {
      return jsonResponse({
        authenticated: true,
        passwordEnabled: false,
        account: { id: 'demo-user', name: 'Demo Workspace' },
      });
    }
    if (path === '/api/auth/login' || path === '/api/auth/logout') {
      return jsonResponse({ ok: true });
    }
    if (path === '/api/workbench') {
      const preferences = readDemoPrefs();
      return jsonResponse({
        tools: [
          { id: 'demo-docs', title: 'DeskFlow 文档', description: '快速部署与使用说明', group: '常用', url: 'https://github.com/240344520/deskflow', revision: 'demo-1' },
          { id: 'demo-docker', title: 'Docker Hub', description: '容器镜像仓库', group: '开发', url: 'https://hub.docker.com', revision: 'demo-2' },
        ],
        groups: ['常用', '开发', '效率'],
        canManage: true,
        preferences,
        devices: [
          { id: 'demo-node-1', name: 'Home Lab NAS', host: 'demo-nas', os: 'Linux', cpu: 18, memory: 42, disk: 56, online: true },
          { id: 'demo-node-2', name: 'Build Server', host: 'demo-ci', os: 'Linux', cpu: 31, memory: 61, disk: 48, online: true },
        ],
        integrations: { docker: false, lan: false, hdIcons: false },
        openTodoApp: false,
        taskService: false,
        preferencesToken: 'demo-token',
        preferencesOwner: 'demo-user',
      });
    }
    if (path === '/api/workbench/preferences') {
      if (method === 'GET') {
        return jsonResponse({ preferences: readDemoPrefs() });
      }
      const current = readDemoPrefs();
      let patch: Record<string, unknown> = {};
      try {
        if (typeof init?.body === 'string') patch = JSON.parse(init.body);
      } catch {
        // ignore invalid json
      }
      const merged = {
        ...current,
        ...(patch.appearance ? { appearance: { ...current.appearance, ...(patch.appearance as object) } } : {}),
        ...(patch.layout ? { layout: { ...current.layout, ...(patch.layout as object) } } : {}),
        ...(patch.desk ? { desk: { ...current.desk, ...(patch.desk as object) } } : {}),
      };
      writeDemoPrefs(merged);
      return jsonResponse({ preferences: merged, saved: true });
    }
    if (path === '/api/workbench/messages/summary') {
      const msgs = demoMessages();
      return jsonResponse({
        unreadCount: msgs.filter(m => m.unread).length,
        latest: { id: msgs[0].id, title: msgs[0].title, createdAt: msgs[0].createdAt, unread: msgs[0].unread },
      });
    }
    if (path === '/api/workbench/messages' || path.startsWith('/api/workbench/messages/')) {
      const msgs = demoMessages();
      return jsonResponse({ messages: msgs, total: msgs.length, hasMore: false });
    }
    if (path === '/api/workbench/status' || path === '/api/workbench/health') {
      return jsonResponse({
        checks: [
          { id: 'github', ok: true, status: 200, latencyMs: 68, checkedAt: Date.now() },
          { id: 'docker-hub', ok: true, status: 200, latencyMs: 92, checkedAt: Date.now() },
          { id: 'cloudflare', ok: true, status: 200, latencyMs: 34, checkedAt: Date.now() },
        ],
        at: Date.now(),
      });
    }
    if (path === '/api/workbench/devices') {
      return jsonResponse({
        at: Date.now(),
        devices: [
          { id: 'demo-node-1', name: 'Home Lab NAS', cpu: 18, memory: 42, disk: 56 },
          { id: 'demo-node-2', name: 'Build Server', cpu: 31, memory: 61, disk: 48 },
        ],
        events: [],
      });
    }
    return jsonResponse({ ok: true });
  };
}
