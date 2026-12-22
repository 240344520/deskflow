import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { request } from 'node:http';
import { join } from 'node:path';

const SOCKET = process.env.DESKFLOW_DOCKER_SOCKET || '/var/run/docker.sock';
const HOST = (process.env.DESKFLOW_LAN_HOST || '').trim();
const DATA_DIR = process.env.DESKFLOW_DATA || './data';
const OVERRIDES_FILE = join(DATA_DIR, 'docker-apps-overrides.json');
const EXCLUDE = new Set(['deskflow']);
// HD-Icons（小迪的图标库，https://github.com/xushier/HD-Icons）地址。
// 默认与 DeskFlow 同主机 50560 端口，可用 DESKFLOW_HD_ICONS_URL 覆盖。
const HD_ICONS_URL = (process.env.DESKFLOW_HD_ICONS_URL || (HOST ? `http://${HOST}:50560` : 'http://127.0.0.1:50560')).trim().replace(/\/+$/, '');

// host 网络容器在 Docker API 中没有端口映射，扫描器无法自动推断访问地址。
// 这里给出默认地址；用户可在 data/docker-apps-overrides.json 中按容器名覆盖/扩充。
// {host} 占位符会在运行时替换为访问者的 LAN IP（或 DESKFLOW_LAN_HOST）。
const DEFAULT_OVERRIDES = {
  embyserver: { url: 'http://{host}:8096', name: 'Emby 影音服务器' },
  dockter: { url: 'http://{host}:9028', name: 'Dockter Agent' },
  lucky: { url: 'http://{host}:16601/xida/', name: 'Lucky 反代/DDNS' },
  clouddrive2: { url: 'http://{host}:19798', name: 'CloudDrive2' },
  'magnet-crawler': { url: 'http://{host}:6001', name: '磁力爬虫' },
  mihomo: { exclude: true }, // 7890 是代理端口，不是 Web 界面
};

async function loadOverrides() {
  try {
    const custom = JSON.parse(await readFile(OVERRIDES_FILE, 'utf8'));
    if (custom && typeof custom === 'object' && !Array.isArray(custom)) {
      return { ...DEFAULT_OVERRIDES, ...custom };
    }
  } catch {}
  return DEFAULT_OVERRIDES;
}

function dockerGet(path) {
  return new Promise((resolve, reject) => {
    const req = request({ socketPath: SOCKET, path, method: 'GET', timeout: 6000 }, res => {
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => {
        const body = Buffer.concat(chunks).toString('utf8');
        if (res.statusCode < 200 || res.statusCode >= 300) return reject(Error('Docker API ' + res.statusCode));
        try { resolve(JSON.parse(body)); } catch { reject(Error('Docker API 返回非 JSON')); }
      });
    });
    req.on('timeout', () => req.destroy(Error('Docker API 超时')));
    req.on('error', reject);
    req.end();
  });
}

function lanHost(req) {
  if (HOST) return HOST;
  const forwarded = req.headers['x-forwarded-host'];
  const host = (forwarded || req.headers.host || '').split(',')[0].trim();
  const ip = host.replace(/:\d+$/, '');
  return /^(\d{1,3}\.){3}\d{1,3}$/.test(ip) ? ip : '';
}

const ICON_MAX_BYTES = 1024 * 1024; // 部分应用 favicon 较大（如 cinechill 266KB），放宽到 1MB。
function iconExt(buf) {
  if (!buf || buf.length < 12 || buf.length > ICON_MAX_BYTES) return null;
  const sig = buf.subarray(0, 8).toString('hex');
  if (sig.startsWith('89504e470d0a1a0a')) return 'png';
  if (sig.startsWith('ffd8ff')) return 'jpg';
  if (sig.startsWith('52494646') && buf.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  if (buf[0] === 0 && buf[1] === 0 && buf[2] === 1 && buf[3] === 0 && buf.length >= 22) return 'ico';
  const head = buf.subarray(0, 512).toString('utf8').trimStart();
  if (/^(?:<\?xml[\s\S]*?\?>\s*)?<svg[\s>]/i.test(head) && !/<script\b/i.test(buf.toString('utf8')) && buf.toString('utf8').includes('</svg>')) return 'svg';
  return null;
}

async function fetchBytes(url, maxBytes, timeoutMs = 2500) {
  // 内联 data: URL（不少应用把图标直接写在 <link rel="icon" href="data:image/svg+xml,...">）
  if (url.startsWith('data:')) {
    const m = /^data:([^;,]*)(;base64)?,([\s\S]*)$/i.exec(url);
    if (!m) return null;
    let buf;
    try {
      buf = m[2] ? Buffer.from(m[3], 'base64') : Buffer.from(decodeURIComponent(m[3]), 'utf8');
    } catch { return null; }
    if (!buf.length || buf.length > maxBytes) return null;
    return { buf, contentType: m[1] || '' };
  }
  const u = new URL(url);
  if (!['http:', 'https:'].includes(u.protocol)) return null;
  try {
    const res = await fetch(u.href, {
      redirect: 'follow', signal: AbortSignal.timeout(timeoutMs),
      headers: { 'user-agent': 'Mozilla/5.0 (compatible; DeskFlow/1.0)', accept: 'image/*,*/*;q=0.8' },
    });
    if (!res.ok) return null;
    const reader = res.body?.getReader();
    if (!reader) return null;
    const chunks = []; let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) { await reader.cancel().catch(() => {}); return null; }
      chunks.push(Buffer.from(value));
    }
    return { buf: Buffer.concat(chunks), contentType: res.headers.get('content-type') || '' };
  } catch { return null; }
}

function htmlIcons(html, baseUrl) {
  const found = [];
  for (const tag of html.match(/<link\b[^>]*>/gi) || []) {
    const rel = (/\brel\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(tag) || []).slice(1).find(Boolean) || '';
    if (!/\bicon\b|apple-touch-icon/i.test(rel)) continue;
    const href = (/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(tag) || []).slice(1).find(Boolean) || '';
    if (!href || (href.startsWith('data:') && !/^data:image\//i.test(href))) continue;
    try {
      const full = href.startsWith('data:') ? href : new URL(href, baseUrl).href;
      const sizes = (/\bsizes\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(tag) || []).slice(1).find(Boolean) || '';
      const maxDim = Math.max(0, ...(sizes.match(/\d+/g) || []).map(Number));
      const score = (href.startsWith('data:') ? 400 : /apple-touch-icon/i.test(rel) ? 300 : /\.svg(\?|$)/i.test(full) ? 250 : /\.png(\?|$)/i.test(full) ? 200 : 100) + Math.min(256, maxDim);
      found.push({ url: full, score });
    } catch {}
  }
  return [...new Map(found.sort((a, b) => b.score - a.score).map(x => [x.url, x.url])).values()];
}

async function storeIcon(dir, buf, ext) {
  const iconsDir = join(dir, 'bookmark-icons');
  await mkdir(iconsDir, { recursive: true, mode: 0o700 });
  const name = createHash('sha256').update(buf).digest('hex').slice(0, 32) + '.' + ext;
  const full = join(iconsDir, name);
  if (!existsSync(full)) {
    const tmp = full + '.' + Math.random().toString(16).slice(2) + '.tmp';
    await writeFile(tmp, buf, { mode: 0o600 });
    await rename(tmp, full);
  }
  return name;
}

async function grabIcon(url, dir) {
  try {
    const candidates = [];
    const page = await fetchBytes(url, 96 * 1024);
    if (page && /html/i.test(page.contentType)) candidates.push(...htmlIcons(page.buf.toString('utf8'), url).slice(0, 4));
    const origin = new URL(url).origin;
    for (const p of ['/apple-touch-icon.png', '/favicon.png', '/favicon.svg', '/favicon.ico']) candidates.push(origin + p);
    const tried = new Set();
    for (const target of candidates) {
      if (tried.has(target)) continue;
      tried.add(target);
      const res = await fetchBytes(target, ICON_MAX_BYTES);
      if (!res) continue;
      const ext = iconExt(res.buf);
      if (ext) return await storeIcon(dir, res.buf, ext);
    }
  } catch {}
  return null;
}

function appFromContainer(c, host, ov = {}) {
  const labels = c.Labels || {};
  const name = (c.Names || []).map(n => n.replace(/^\//, '')).sort()[0] || c.Id?.slice(0, 12) || 'container';
  if (EXCLUDE.has(name) || ov.exclude) return null;
  const image = c.Image || '';
  let url = ov.url ? String(ov.url).replace(/\{host\}/g, host || HOST || '127.0.0.1') : '';
  if (!url) url = labels['homepage.href'] || labels['homarr.href'] || labels['deskflow.href'] || '';
  const ports = (c.Ports || []).filter(p => p.PublicPort && p.IP !== '::1' && p.IP !== '127.0.0.1');
  if (!url && ports.length) {
    const prefer = [80, 443, 3000, 3800, 5000, 8000, 8080, 8096];
    const httpPort = ports.find(p => prefer.includes(p.PublicPort)) || ports[0];
    const target = host || httpPort.IP || '127.0.0.1';
    url = `http://${target}:${httpPort.PublicPort}`;
  }
  if (!url) return null;
  try { new URL(url); } catch { return null; }
  const title = ov.name || labels['homepage.name'] || labels['homarr.name'] || labels['deskflow.name'] || name;
  const group = ov.group || labels['homepage.group'] || labels['homarr.group'] || labels['deskflow.group'] || 'NAS 应用';
  return {
    id: 'nas-' + c.Id.slice(0, 12),
    name: String(title).slice(0, 120),
    url,
    group: String(group).slice(0, 40),
    container: name,
    image,
    ports: ports.map(p => p.PublicPort),
  };
}

// 仅允许抓取本机/内网地址，避免被当作任意 URL 的 SSRF 代理。
function isLanTarget(raw) {
  let u;
  try { u = new URL(raw); } catch { return null; }
  if (!['http:', 'https:'].includes(u.protocol)) return null;
  if (u.username || u.password) return null;
  const host = u.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host === '::1') return u.href;
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (!m) return null; // 域名不走这条路（公网图标由 preferences 的 fetchSiteIcon 处理）
  const [a, b] = [Number(m[1]), Number(m[2])];
  const privateRange = a === 10 || a === 127
    || (a === 172 && b >= 16 && b <= 31)
    || (a === 192 && b === 168)
    || (a === 169 && b === 254)
    || (a === 100 && b >= 64 && b <= 127);
  return privateRange ? u.href : null;
}

// 批量刷新书签图标：地址为桌面已保存的书签（用户自有），且只接受内网地址。
export async function handleRefreshIcons(req, res, { reply, dir, readJson }) {
  try {
    const body = await readJson(req, 64 * 1024);
    const urls = Array.isArray(body?.urls) ? body.urls.filter(u => typeof u === 'string').slice(0, 60) : [];
    if (!urls.length) return reply(res, 400, { error: '没有需要刷新的图标。' });
    const targets = urls.map(u => ({ original: u, url: isLanTarget(u) })).filter(x => x.url);
    const results = await Promise.all(targets.map(async ({ original, url }) => ({
      url: original,
      icon: await grabIcon(url, dir),
    })));
    return reply(res, 200, { icons: results });
  } catch (e) {
    return reply(res, 502, { error: '刷新图标失败：' + (e.message || e) });
  }
}

// HD-Icons 图标库：把内网的 HD-Icons 服务代理给书签编辑器选用。
function hdIconUrl(type, name) {
  const folder = type === 'upload' ? 'upload' : 'HD-Icons/' + type;
  return `${HD_ICONS_URL}/icons/${folder}/${encodeURIComponent(name)}`;
}
function hdThumbUrl(type, name) {
  if (/\.svg$/i.test(name) || type === 'upload') return hdIconUrl(type, name);
  return `${HD_ICONS_URL}/icons/thumbnails/${encodeURIComponent(type)}/${encodeURIComponent(name)}`;
}
function sameOrigin(url) {
  try {
    const u = new URL(url), base = new URL(HD_ICONS_URL);
    return u.protocol === base.protocol && u.host === base.host;
  } catch { return false; }
}

export async function handleHdIconSearch(req, res, { reply, url }) {
  const q = (url.searchParams.get('q') || '').trim().slice(0, 80);
  if (!q) return reply(res, 200, { items: [] });
  try {
    const target = `${HD_ICONS_URL}/images?type=all&search=${encodeURIComponent(q)}`;
    const res2 = await fetch(target, { signal: AbortSignal.timeout(6000) });
    if (!res2.ok) throw Error('HD-Icons ' + res2.status);
    const rows = await res2.json();
    const items = (Array.isArray(rows) ? rows : []).slice(0, 120)
      .filter(r => r && typeof r.name === 'string' && typeof r.type === 'string' && /^[a-z0-9-]+$/i.test(r.type))
      .map(r => ({ name: r.name, type: r.type, url: hdIconUrl(r.type, r.name), thumb: hdThumbUrl(r.type, r.name) }));
    return reply(res, 200, { items, base: HD_ICONS_URL });
  } catch (e) {
    return reply(res, 502, { error: '搜索图标库失败：' + (e.message || e) });
  }
}

export async function handleHdIconPick(req, res, { reply, dir, readJson }) {
  try {
    const body = await readJson(req, 16 * 1024);
    const url = typeof body?.url === 'string' ? body.url : '';
    if (!url || !sameOrigin(url) || !/^https?:\/\//i.test(url)) {
      return reply(res, 400, { error: '图标地址无效。' });
    }
    const res2 = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res2.ok) throw Error('HD-Icons ' + res2.status);
    const buf = Buffer.from(await res2.arrayBuffer());
    if (buf.length > 512 * 1024) return reply(res, 400, { error: '图标文件过大。' });
    const ext = iconExt(buf);
    if (!ext) return reply(res, 400, { error: '不支持的图标格式。' });
    const icon = await storeIcon(dir, buf, ext);
    return reply(res, 200, { icon });
  } catch (e) {
    return reply(res, 502, { error: '获取图标失败：' + (e.message || e) });
  }
}

export async function handleDockerApps(req, res, { reply, dir }) {
  if (!existsSync(SOCKET)) {
    return reply(res, 503, { error: '未检测到 Docker socket。请在 compose 中挂载 /var/run/docker.sock:ro。' });
  }
  try {
    const containers = await dockerGet('/containers/json?all=0');
    const host = lanHost(req);
    const overrides = await loadOverrides();
    const apps = containers.map(c => {
      const name = (c.Names || []).map(n => n.replace(/^\//, '')).sort()[0] || '';
      return appFromContainer(c, host, overrides[name] || {});
    }).filter(Boolean).sort((a, b) => a.name.localeCompare(b.name));
    // Grab icons for discovered apps (addresses come from the local Docker daemon, trusted).
    const withIcons = await Promise.all(apps.map(async app => ({ ...app, icon: await grabIcon(app.url, dir) })));
    return reply(res, 200, { apps: withIcons, host, count: withIcons.length });
  } catch (e) {
    return reply(res, 502, { error: '扫描 Docker 失败：' + (e.message || e) });
  }
}
