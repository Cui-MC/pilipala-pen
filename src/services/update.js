import { httpGet } from './net.js';
import { getJson, setJson } from './storage.js';
import { getPlayerModule } from './player.js';

export const APP_VERSION = '1.0.6';
const REPO = 'Cui-MC/pilipala-pen';
// 词典笔到 GitHub 的 DNS 会被劫持；这里登记多个镜像，默认并发竞速，
// 也可在「我的 → 更新镜像源」里手动指定，成功过的镜像下次自动优先。
export const UPDATE_MIRRORS = [
  { name: 'GitHub', api: 'https://api.github.com/repos/' + REPO + '/releases/latest', prefix: '' },
  { name: 'ghproxy.net', api: 'https://ghproxy.net/https://api.github.com/repos/' + REPO + '/releases/latest', prefix: 'https://ghproxy.net/' },
  { name: 'ghfast.top', api: 'https://ghfast.top/https://api.github.com/repos/' + REPO + '/releases/latest', prefix: 'https://ghfast.top/' },
  { name: 'gh-proxy.com', api: 'https://gh-proxy.com/https://api.github.com/repos/' + REPO + '/releases/latest', prefix: 'https://gh-proxy.com/' },
  { name: 'ghproxy.cc', api: 'https://ghproxy.cc/https://api.github.com/repos/' + REPO + '/releases/latest', prefix: 'https://ghproxy.cc/' }
];
// 向后兼容：旧代码按 MIRRORS 引用同一份镜像表。
export const MIRRORS = UPDATE_MIRRORS;

export const ICON_MIRRORS = [
  'https://ghproxy.net/https://raw.githubusercontent.com/' + REPO + '/main/docs/assets/icons/',
  'https://ghfast.top/https://raw.githubusercontent.com/' + REPO + '/main/docs/assets/icons/',
  'https://gh-proxy.com/https://raw.githubusercontent.com/' + REPO + '/main/docs/assets/icons/',
  'https://cdn.jsdelivr.net/gh/' + REPO + '@main/docs/assets/icons/'
];

const MIRROR_KEY = 'bili_update_mirror';

export function iconUrl(name) {
  return ICON_MIRRORS[0] + name + '.png';
}

export function parseVersion(v) {
  const m = String(v || '').match(/v?(\d+)\.(\d+)\.(\d+)/i);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

export function isNewer(latest, current) {
  const a = parseVersion(latest), b = parseVersion(current);
  if (!a || !b) return false;
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i];
  return false;
}

// 可选源列表（auto 之外的名称即手动指定项）
export function mirrorNames() {
  return ['auto'].concat(UPDATE_MIRRORS.map((m) => m.name));
}

export async function getPreferredMirror() {
  const v = await getJson(MIRROR_KEY, null);
  const name = v && v.name;
  if (name && UPDATE_MIRRORS.some((m) => m.name === name)) return name;
  return 'auto';
}

export async function setPreferredMirror(name) {
  const ok = name && (name === 'auto' || UPDATE_MIRRORS.some((m) => m.name === name));
  await setJson(MIRROR_KEY, { name: ok ? name : 'auto', at: Date.now() });
}

// 把 GitHub 原始下载地址映射到指定镜像（无前缀的源原样返回）
export function mirrorAssetUrl(url, mirrorName) {
  const m = UPDATE_MIRRORS.find((x) => x.name === mirrorName);
  if (!m || !m.prefix || !url) return url;
  return m.prefix + url;
}

export function findReleaseAsset(release, suffix) {
  const list = (release && release.assets) || [];
  const want = String(suffix || '.amr').toLowerCase();
  return list.find((a) => String(a.name || '').toLowerCase().endsWith(want)) || null;
}

// 按机型挑安装包：X7（960 宽）用含 X7 的资产，X5（800 宽）用含 X5 的资产。
// 资产名里带机型标记但对不上本机时返回 null（宁可不装也不把 X7 包装到 X5 上）；
// 没有机型标记的通用 amr（旧版本单包）回退到它。
export function pickUpdateAsset(release, screenWidth) {
  const list = ((release && release.assets) || []).filter((a) => /\.amr$/i.test(String(a.name || '')));
  if (!list.length) return null;
  const want = Number(screenWidth) >= 900 ? 'x7' : 'x5';
  const hit = list.find((a) => String(a.name || '').toLowerCase().indexOf(want) >= 0);
  if (hit) return hit;
  const tagged = list.find((a) => /x[57]/i.test(String(a.name || '')));
  return tagged ? null : list[0];
}

// downloadFile 的返回值有多种形态（真机实测 result 是字符串路径）：
// {result:'/path'} / {result:{filePath}} / {filePath} / '/path'。
export function extractDownloadPath(res) {
  if (typeof res === 'string') return res;
  if (!res || typeof res !== 'object') return '';
  const r = res.result;
  if (typeof r === 'string') return r;
  if (r && typeof r === 'object') {
    if (typeof r.filePath === 'string' && r.filePath) return r.filePath;
    if (typeof r.path === 'string' && r.path) return r.path;
  }
  if (typeof res.filePath === 'string' && res.filePath) return res.filePath;
  if (typeof res.path === 'string' && res.path) return res.path;
  return '';
}

// 下载落盘目录（miniapp 以 root 运行，这几个目录实测可写）。
export const UPDATE_SAVE_DIRS = ['/userdisk/miniapp/downloaded', '/userdata/miniapp/downloaded', '/tmp'];
export const UPDATE_SAVE_NAME = 'pilipala-update.amr';

function httpJsapi() {
  try {
    const f = typeof $falcon !== 'undefined' ? $falcon : null;
    return (f && f.jsapi && f.jsapi.http) || null;
  } catch (e) { return null; }
}

export function downloadAsset(url, dir) {
  const api = httpJsapi();
  if (!api || typeof api.downloadFile !== 'function') {
    return Promise.resolve({ ok: false, message: 'downloadFile 不可用' });
  }
  return new Promise((resolve) => {
    let settled = false;
    const done = (v) => { if (!settled) { settled = true; clearTimeout(guard); resolve(v); } };
    const guard = setTimeout(() => done({ ok: false, message: '下载超时' }), 180000);
    try {
      const ret = api.downloadFile(
        { url: url, savePath: dir, saveName: UPDATE_SAVE_NAME },
        (res, err) => {
          if (err) {
            done({ ok: false, message: (err && (err.message || err.errorMessage)) || '下载失败' });
            return;
          }
          const p = extractDownloadPath(res);
          done(p ? { ok: true, filePath: p } : { ok: false, message: '未拿到文件路径' });
        }
      );
      if (ret && typeof ret.then === 'function') {
        ret.then(
          (res) => {
            const p = extractDownloadPath(res);
            done(p ? { ok: true, filePath: p } : { ok: false, message: '未拿到文件路径' });
          },
          (e) => done({ ok: false, message: (e && (e.message || e.errorMessage)) || '下载失败' })
        );
      }
    } catch (e) {
      done({ ok: false, message: (e && e.message) || String(e) });
    }
  });
}

// 下载更新包到磁盘（二进制经 QuickJS 字符串会损坏，所以必须走原生 downloadFile）。
export async function downloadUpdate(url) {
  let last = { ok: false, message: '下载失败' };
  for (let i = 0; i < UPDATE_SAVE_DIRS.length; i++) {
    const r = await downloadAsset(url, UPDATE_SAVE_DIRS[i]);
    if (r && r.ok) return r;
    last = r || last;
    if (r && r.message === '下载超时') break;
  }
  return last;
}

// 安装 .amr：调 native installAmr（内部 fork/exec /bin/miniapp_cli install）。
export async function installUpdate(filePath) {
  if (!filePath || typeof filePath !== 'string') {
    return { ok: false, message: '安装包路径为空' };
  }
  let mod = null;
  try {
    mod = await getPlayerModule();
  } catch (e) {
    return { ok: false, message: '播放器模块不可用' };
  }
  if (!mod || typeof mod.installAmr !== 'function') {
    return { ok: false, message: '当前原生模块不支持应用内安装（需 1.0.4 及以上）' };
  }
  let r = null;
  try {
    r = await mod.installAmr(filePath);
  } catch (e) {
    return { ok: false, message: '安装调用失败' };
  }
  const o = r && typeof r === 'object' ? r : {};
  if (o.ok) return { ok: true, rc: o.rc };
  return { ok: false, code: o.code || '', message: o.error || '安装失败' };
}

function checkMirror(m) {
  return httpGet(m.api, {
    headers: { 'User-Agent': 'pilipala-pen', Accept: 'application/vnd.github+json' },
    timeout: 12000
  }).then((r) => {
    if (!r || r.statusCode !== 200) throw new Error('请求失败（' + ((r && r.statusCode) || 0) + '）');
    let j;
    try { j = JSON.parse(r.body || '{}'); } catch (e) { throw new Error('响应解析失败'); }
    if (!j || !j.tag_name) throw new Error('未找到发布版本');
    return {
      ok: true, mirror: m.name, tag: String(j.tag_name || ''), name: String(j.name || ''),
      url: String(j.html_url || ''), notes: String(j.body || ''),
      assets: (Array.isArray(j.assets) ? j.assets : []).map((a) => ({
        name: String(a.name || ''), url: String(a.browser_download_url || ''), size: Number(a.size) || 0
      }))
    };
  });
}

// preferred: 'auto'（默认）或镜像名。并发请求镜像表，返回最先成功的源；
// 成功源写入 storage，下次 auto 时优先使用，其余镜像仍作为兜底。
export function fetchLatestRelease(preferred) {
  return getPreferredMirror().then((saved) => {
    const pref = preferred && preferred !== 'auto' ? preferred : saved;
    const order = [];
    const push = (name) => {
      const m = UPDATE_MIRRORS.find((x) => x.name === name);
      if (m && !order.some((x) => x.name === m.name)) order.push(m);
    };
    if (pref && pref !== 'auto') push(pref);
    UPDATE_MIRRORS.forEach((m) => push(m.name));
    return order;
  }).then((order) => new Promise((resolve) => {
    let pending = order.length;
    let done = false;
    let last = '网络请求失败';
    order.forEach((m) => {
      checkMirror(m).then((r) => {
        if (done) return;
        done = true;
        setJson(MIRROR_KEY, { name: r.mirror, at: Date.now() });
        resolve(r);
      }).catch((e) => {
        last = (e && e.message) || last;
        if (done) return;
        if (--pending === 0) resolve({ ok: false, message: last });
      });
    });
  }));
}

// 把发布说明 Markdown 切成逐行文本（Falcon 的 <text> 内容里有换行会整块不渲染，
// 所以更新页把说明按行拆成独立 <text>；空行用占位 div 保留段落间距）。
export function bodyLines(body, maxLines) {
  const cap = Number(maxLines) > 0 ? Number(maxLines) : 400;
  const raw = typeof body === 'string' ? body : '';
  const out = [];
  const rows = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  for (let i = 0; i < rows.length && out.length < cap; i++) {
    let s = rows[i];
    s = s.replace(/^\s*#{1,6}\s*/, '');
    s = s.replace(/^\s*>\s?/, '');
    s = s.replace(/^\s*[-*+]\s+/, '· ');
    s = s.replace(/^\s*\d+[.)]\s+/, (m) => m.trim() + ' ');
    s = s.replace(/\*\*([^*]*)\*\*/g, '$1');
    s = s.replace(/`([^`]*)`/g, '$1');
    s = s.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1');
    s = s.replace(/[ \t]+$/g, '');
    if (!s.trim()) {
      if (out.length && out[out.length - 1] !== '') out.push('');
      continue;
    }
    out.push(s);
  }
  while (out.length && out[out.length - 1] === '') out.pop();
  // 开头孤立的版本号行与弹窗标题重复，丢掉
  if (out.length && /^v?\d+(\.\d+){0,3}$/i.test(out[0].trim())) out.shift();
  return out;
}
