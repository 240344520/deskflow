import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { detectIconExt, storeBookmarkIcon, extractHtmlIcons } from './preferences.mjs';
import { request } from 'node:http';
import { join } from 'node:path';

const SOCKET = process.env.DESKFLOW_DOCKER_SOCKET || '';
const HOST = (process.env.DESKFLOW_LAN_HOST || '').trim().toLowerCase();
const DATA_DIR = process.env.DESKFLOW_DATA || './data';
const OVERRIDES_FILE = join(DATA_DIR, 'docker-apps-overrides.json');
const EXCLUDE = new Set(['deskflow']);
const HD_ICONS_URL = (process.env.DESKFLOW_HD_ICONS_URL || '').trim().replace(/\/+$/, '');
export const integrations = { docker: Boolean(HOST && existsSync(SOCKET)), lan: Boolean(HOST), hdIcons: Boolean(HD_ICONS_URL) };

async function loadOverrides() {
  try {
    const custom = JSON.parse(await readFile(OVERRIDES_FILE, 'utf8'));
    if (custom && typeof custom === 'object' && !Array.isArray(custom)) {
      return custom;
    }
    throw Error('配置格式错误');
  } catch (error) {
    if (error.code === 'ENOENT') return {};
    throw Error('请检查 docker-apps-overrides.json');
  }
}

function dockerGet(path) {
  return new Promise((resolve, reject) => {
    const req = request({ socketPath: SOCKET, path, method: 'GET', timeout: 6000 }, res => {
      const chunks = [];
      let size = 0;
      res.on('error', reject);
      res.on('data', c => {
        size += c.length;
        if (size > 8 * 1024 * 1024) res.destroy(Error('容器清单过大'));
        else chunks.push(c);
      });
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

const ICON_MAX_BYTES = 1024 * 1024;
const iconExt = buf => detectIconExt(buf, ICON_MAX_BYTES);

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
      redirect: 'error', signal: AbortSignal.timeout(timeoutMs),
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

async function collectIcons(targets, dir) {
  const results = [];
  for (let i = 0; i < targets.length; i += 4) {
    await Promise.all(targets.slice(i, i + 4).map(async t => {
      results.push({url:t.original, icon:await grabIcon(t.url,dir)});
    }));
  }
  return results;
}

async function grabIcon(url, dir) {
  try {
    const deadline=Date.now()+4500;
    const candidates = [];
    const page = await fetchBytes(url, 96 * 1024);
    if (page && /html/i.test(page.contentType)) candidates.push(...extractHtmlIcons(page.buf.toString('utf8'), url, true).slice(0, 4));
    const origin = new URL(url).origin;
    for (const p of ['/apple-touch-icon.png', '/favicon.png', '/favicon.svg', '/favicon.ico']) candidates.push(origin + p);
    const tried = new Set();
    for (const target of candidates) {
      if (!target.startsWith('data:image/') && new URL(target).origin !== origin) continue;
      if (tried.has(target)) continue;
      tried.add(target);
      const left=deadline-Date.now();
      if(left<=0)break;
      const res = await fetchBytes(target, ICON_MAX_BYTES,Math.min(left,1500));
      if (!res) continue;
      const ext = iconExt(res.buf);
      if (ext) return await storeBookmarkIcon(dir, res.buf, ext);
    }
  } catch {}
  return null;
}

function appFromContainer(c, host, ov = {}) {
  const labels = c.Labels || {};
  const name = (c.Names || []).map(n => n.replace(/^\//, '')).sort()[0] || c.Id?.slice(0, 12) || 'container';
  if (EXCLUDE.has(name) || ov.exclude) return null;
  const image = c.Image || '';
  let url = ov.url ? String(ov.url).replace(/\{host\}/g, host) : '';
  if (!url) url = labels['homepage.href'] || labels['homarr.href'] || labels['deskflow.href'] || '';
  const ports = (c.Ports || []).filter(p => p.PublicPort && p.Type === 'tcp' && p.IP !== '::1' && p.IP !== '127.0.0.1');
  if (!url && ports.length) {
    const prefer = [80, 443, 3000, 3800, 5000, 8000, 8080, 8096];
    const httpPort = ports.find(p => prefer.includes(p.PrivatePort)) || ports[0];
    const target = host;
    url = `${httpPort.PrivatePort === 443 ? 'https' : 'http'}://${target}:${httpPort.PublicPort}`;
  }
  if (!url) return null;
  try { const u=new URL(url); if (!/^https?:$/.test(u.protocol) || u.username || u.password) return null; url=u.href; } catch { return null; }
  const title = ov.name || labels['homepage.name'] || labels['homarr.name'] || labels['deskflow.name'] || name;
  const group = ov.group || labels['homepage.group'] || labels['homarr.group'] || labels['deskflow.group'] || '';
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
  return HOST && u.hostname === HOST && !u.search && !u.hash ? u.href : null;
}

export async function handleRefreshIcons(req, res, { reply, dir, readJson }) {
  try {
    const body = await readJson(req, 64 * 1024);
    const urls = Array.isArray(body?.urls) ? body.urls.filter(u => typeof u === 'string').slice(0, 60) : [];
    if (!urls.length) return reply(res, 400, { error: '没有需要刷新的图标。' });
    const targets = urls.map(u => ({ original: u, url: isLanTarget(u) })).filter(x => x.url);
    const results = await collectIcons(targets, dir);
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
function validItem(type,name) {
  return typeof type==='string' && /^[a-z0-9-]{1,64}$/i.test(type) &&
    typeof name==='string' && /^[^/\\%?#\x00-\x1f]{1,180}\.(png|webp|jpe?g|svg|ico)$/i.test(name);
}

export async function handleHdIconSearch(req, res, { reply, url }) {
  const q = (url.searchParams.get('q') || '').trim().slice(0, 80);
  if (!q) return reply(res, 200, { items: [] });
  try {
    const target = `${HD_ICONS_URL}/images?type=all&search=${encodeURIComponent(q)}`;
    const data = await fetchBytes(target, 2 * 1024 * 1024, 6000);
    if (!data) throw Error('图标库不可用');
    const rows = JSON.parse(data.buf.toString());
    const items = (Array.isArray(rows) ? rows : []).filter(r=>r && validItem(r.type,r.name)).slice(0,120)
      .map(({name,type})=>({name,type,thumb:'/api/workbench/hd-icons/preview?'+new URLSearchParams({type,name})}));
    return reply(res, 200, { items });
  } catch (e) {
    return reply(res, 502, { error: '搜索图标库失败，请检查服务配置。' });
  }
}

export async function handleHdIconPick(req, res, { reply, dir, readJson }) {
  try {
    const preview = req.method === 'GET';
    const {type,name} = preview ? Object.fromEntries(new URL(req.url,'http://localhost').searchParams) : await readJson(req, 16384);
    if (!validItem(type,name)) return reply(res,400,{error:'图标地址无效。'});
    const file = await fetchBytes(hdIconUrl(type,name),ICON_MAX_BYTES,8000);
    if (!file) return reply(res,502,{error:'图标不可用或过大。'});
    const {buf}=file;
    const ext = iconExt(buf);
    if (!ext) return reply(res, 400, { error: '不支持的图标格式。' });
    if (preview) {
      res.writeHead(200,{'content-type':ext==='svg'?'image/svg+xml':ext==='jpg'?'image/jpeg':ext==='ico'?'image/x-icon':'image/'+ext,
        'content-security-policy':"default-src 'none'; sandbox",'x-content-type-options':'nosniff','cache-control':'private, max-age=300'});
      return res.end(buf);
    }
    const icon = await storeBookmarkIcon(dir, buf, ext);
    return reply(res, 200, { icon });
  } catch (e) {
    return reply(res, 502, { error: '获取图标失败：' + (e.message || e) });
  }
}

export async function handleDockerApps(req, res, { reply, dir }) {
  if (!existsSync(SOCKET)) {
    return reply(res, 503, { error: '未检测到 Docker socket。请检查受限代理配置。' });
  }
  try {
    const containers = await dockerGet('/containers/json?all=0');
    const host = HOST;
    const overrides = await loadOverrides();
    const apps = containers.map(c => {
      const name = (c.Names || []).map(n => n.replace(/^\//, '')).sort()[0] || '';
      return appFromContainer(c, host, overrides[name] || {});
    }).filter(Boolean).sort((a, b) => a.name.localeCompare(b.name));
    return reply(res, 200, { apps, count: apps.length });
  } catch (e) {
    return reply(res, 502, { error: '扫描 Docker 失败：' + (e.message || e) });
  }
}
