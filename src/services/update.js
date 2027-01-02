import { httpGet } from './net.js';
import { getJson, setJson } from './storage.js';
import { getPlayerModule } from './player.js';

export const APP_VERSION = '1.2.1';
const REPO = 'Cui-MC/pilipala-pen';
// 词典笔到 GitHub 的 DNS 会被劫持；默认首选 ghfast.top（最快最稳），
// 它失败时才并发竞速其余镜像；也可在「我的 → 更新镜像源」里手动指定。
export const UPDATE_MIRRORS = [
  { name: 'ghfast.top', api: 'https://ghfast.top/https://api.github.com/repos/' + REPO + '/releases/latest', prefix: 'https://ghfast.top/' },
  { name: 'ghproxy.net', api: 'https://ghproxy.net/https://api.github.com/repos/' + REPO + '/releases/latest', prefix: 'https://ghproxy.net/' },
  { name: 'gh-proxy.com', api: 'https://gh-proxy.com/https://api.github.com/repos/' + REPO + '/releases/latest', prefix: 'https://gh-proxy.com/' },
  { name: 'ghproxy.cc', api: 'https://ghproxy.cc/https://api.github.com/repos/' + REPO + '/releases/latest', prefix: 'https://ghproxy.cc/' },
  { name: 'GitHub', api: 'https://api.github.com/repos/' + REPO + '/releases/latest', prefix: '' }
];
export const DEFAULT_MIRROR = 'ghfast.top';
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
  if (name && mirrorNames().indexOf(name) >= 0) return name;
  return DEFAULT_MIRROR;
}

export async function setPreferredMirror(name) {
  const ok = name && (name === 'auto' || UPDATE_MIRRORS.some((m) => m.name === name));
  await setJson(MIRROR_KEY, { name: ok ? name : DEFAULT_MIRROR, at: Date.now() });
}

// 把 GitHub 原始下载地址映射到指定镜像（无前缀的源原样返回）
export function mirrorAssetUrl(url, mirrorName) {
  const m = UPDATE_MIRRORS.find((x) => x.name === mirrorName);
  if (!m || !m.prefix || !url) return url;
  return m.prefix + url;
}

// 安装包候选地址：所选镜像优先，其余按镜像表顺序，最后是原始地址
export function assetUrls(url, preferred) {
  const urls = [];
  const push = (u) => { if (u && urls.indexOf(u) < 0) urls.push(u); };
  if (UPDATE_MIRRORS.some((m) => m.name === preferred)) push(mirrorAssetUrl(url, preferred));
  UPDATE_MIRRORS.forEach((m) => push(mirrorAssetUrl(url, m.name)));
  push(url);
  return urls;
}

// 原生下载只有一个全局槽位（startDownload/cancelDownload）：检查更新与下载安装包排队使用，
// 且只取消自己发起的下载。
let downloadSlot = Promise.resolve();
function withDownloadSlot(task) {
  const result = downloadSlot.then(() => task());
  downloadSlot = result.catch(() => {});
  return result;
}

async function cancelOwnDownload(mod) {
  try { if (typeof mod.cancelDownload === 'function') await mod.cancelDownload(); } catch (e) {}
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

// 查询已下载文件大小（native player.fileSize）；不可用时返回 -1。
export async function fileSizeOf(path) {
  try {
    const mod = await getPlayerModule();
    if (!mod || typeof mod.fileSize !== 'function' || !path) return -1;
    const r = await mod.fileSize(path);
    return r && r.ok ? Number(r.size) : -1;
  } catch (e) { return -1; }
}

// 原生异步下载（native startDownload → fork/exec 系统 curl/wget）：
// Falcon downloadFile 对镜像前缀 URL（https://ghfast.top/https://github.com/...）会挂起，
// 原生下载每 300ms 轮询 downloadStatus() 读落盘大小，进度真实可见。
// 旧原生库（无 startDownload）返回 null，由调用方回退 Falcon downloadFile。
export async function nativeDownload(url, dest, total, onProgress) {
  let mod = null;
  try { mod = await getPlayerModule(); } catch (e) { mod = null; }
  if (!mod || typeof mod.startDownload !== 'function' || typeof mod.downloadStatus !== 'function') return null;
  return withDownloadSlot(() => runNativeDownload(mod, url, dest, total, onProgress));
}

async function runNativeDownload(mod, url, dest, total, onProgress) {
  let started = null;
  try { started = await mod.startDownload(url, dest); } catch (e) { started = null; }
  if (!started || !started.ok) return null;
  const report = (loaded) => {
    if (typeof onProgress !== 'function') return;
    try { onProgress(Math.max(0, Number(loaded) || 0), Number(total) || 0); } catch (e) {}
  };
  return new Promise((resolve) => {
    let done = false;
    let guard = null;
    const finish = (v) => {
      if (done) return;
      done = true;
      if (timer) clearInterval(timer);
      if (guard) clearTimeout(guard);
      resolve(v);
    };
    const timer = setInterval(() => {
      Promise.resolve(mod.downloadStatus()).then((st) => {
        if (done) return;
        const o = st && typeof st === 'object' ? st : {};
        const sz = Number(o.size) || 0;
        if (o.running) { report(sz); return; }
        if (Number(o.rc) === 0 && sz > 0 && (!total || sz >= total)) { report(total || sz); finish({ ok: true, filePath: o.dest || dest, size: sz }); }
        else finish({ ok: false, message: (sz > 0 && total && sz < total) ? '下载不完整' : ('下载失败（退出码 ' + o.rc + '）') });
      }).catch(() => {});
    }, 300);
    guard = setTimeout(() => {
      if (done) return;
      cancelOwnDownload(mod).then(() => finish({ ok: false, message: '下载超时' }));
    }, 100000);
  });
}

// 下载更新包到磁盘（二进制经 QuickJS 字符串会损坏，所以必须走原生下载）。
// total/onProgress 可选：回调 onProgress(loadedBytes, totalBytes) 驱动更新页进度条。
export async function downloadUpdate(url, total, onProgress) {
  const nativeDest = '/tmp/' + UPDATE_SAVE_NAME;
  const nr = await nativeDownload(url, nativeDest, total, onProgress);
  if (nr) return nr;
  // 回退：旧原生库没有 startDownload 时走 Falcon downloadFile（无实时进度）。
  let last = { ok: false, message: '下载失败' };
  const report = (loaded) => {
    if (typeof onProgress !== 'function') return;
    try { onProgress(Math.max(0, Number(loaded) || 0), Number(total) || 0); } catch (e) {}
  };
  for (let i = 0; i < UPDATE_SAVE_DIRS.length; i++) {
    const dir = UPDATE_SAVE_DIRS[i];
    const file = String(dir).replace(/\/+$/, '') + '/' + UPDATE_SAVE_NAME;
    let timer = null;
    let stopped = false;
    if (typeof onProgress === 'function') {
      const tick = () => {
        if (stopped) return;
        fileSizeOf(file).then((sz) => { if (!stopped && sz >= 0) report(sz); });
      };
      timer = setInterval(tick, 400);
      tick();
    }
    const r = await downloadAsset(url, dir);
    stopped = true;
    if (timer) { clearInterval(timer); timer = null; }
    if (r && r.ok) {
      report(total || (await fileSizeOf(r.filePath || file)));
      return r;
    }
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

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseReleaseJson(j, mirrorName) {
  if (!j || !j.tag_name) throw new Error('未找到发布版本');
  return {
    ok: true, mirror: mirrorName, tag: String(j.tag_name || ''), name: String(j.name || ''),
    url: String(j.html_url || ''), notes: String(j.body || ''),
    assets: (Array.isArray(j.assets) ? j.assets : []).map((a) => ({
      name: String(a.name || ''), url: String(a.browser_download_url || ''), size: Number(a.size) || 0
    }))
  };
}

// 原生 curl 取 release JSON：设备上 Falcon http 常被 DNS 劫持/超时，
// 而系统 curl 可直连 GitHub API 或走镜像；下载到 /tmp 后由原生 readText 读回。
// 返回 release 对象；不可用/失败返回 null（调用方回退 Falcon httpGet）。
async function checkMirrorNative(m, timeoutMs) {
  let mod = null;
  try { mod = await getPlayerModule(); } catch (e) { mod = null; }
  if (!mod || typeof mod.startDownload !== 'function' || typeof mod.readText !== 'function' || typeof mod.downloadStatus !== 'function') return null;
  return withDownloadSlot(() => runNativeCheck(mod, m, timeoutMs));
}

async function runNativeCheck(mod, m, timeoutMs) {
  const dest = '/tmp/pilipala-upd.json';
  let st = null;
  try { st = await mod.startDownload(String(m.api), dest); } catch (e) { st = null; }
  if (!st || !st.ok) return null;
  const t0 = Date.now();
  try {
    for (;;) {
      await sleep(150);
      const s = await mod.downloadStatus();
      if (!s || !s.running) {
        if (s && Number(s.rc) === 0 && Number(s.size) > 0) {
          const f = await mod.readText(dest);
          if (f && f.ok) {
            try { return parseReleaseJson(JSON.parse(f.text), m.name); } catch (e) { return null; }
          }
        }
        return null;
      }
      if (Date.now() - t0 > timeoutMs) {
        await cancelOwnDownload(mod);
        return null;
      }
    }
  } catch (e) {
    await cancelOwnDownload(mod);
    return null;
  }
}

function checkMirrorFalcon(m, timeoutMs) {
  return httpGet(m.api, {
    headers: { 'User-Agent': 'pilipala-pen', Accept: 'application/vnd.github+json' },
    timeout: timeoutMs
  }).then((r) => {
    if (!r || r.statusCode !== 200) throw new Error('请求失败（' + ((r && r.statusCode) || 0) + '）');
    let j;
    try { j = JSON.parse(r.body || '{}'); } catch (e) { throw new Error('响应解析失败'); }
    return parseReleaseJson(j, m.name);
  });
}

async function checkMirror(m, timeoutMs) {
  const limit = timeoutMs || 6000;
  const nativeR = await checkMirrorNative(m, limit);
  if (nativeR) return nativeR;
  return checkMirrorFalcon(m, limit);
}

// preferred: 'auto' 或镜像名。候选顺序：偏好源（默认 ghfast.top；它不代理 api.github.com
// 会快速失败）→ GitHub 直连 API → 其余镜像，逐个尝试、成功即返回。
// 不覆盖用户选择的镜像（保持默认 ghfast.top，除非用户在「更新镜像源」里切换）。
export function fetchLatestRelease(preferred) {
  return getPreferredMirror().then(async (saved) => {
    const pref = preferred && preferred !== 'auto' ? preferred : saved;
    const ordered = [];
    const push = (m) => { if (m && ordered.indexOf(m) < 0) ordered.push(m); };
    if (pref && pref !== 'auto') push(UPDATE_MIRRORS.find((x) => x.name === pref));
    push(UPDATE_MIRRORS.find((x) => x.name === 'GitHub'));
    UPDATE_MIRRORS.forEach(push);
    let last = '网络请求失败';
    for (let i = 0; i < ordered.length; i++) {
      try {
        const r = await checkMirror(ordered[i], 6000);
        if (r && r.ok) return r;
      } catch (e) { last = (e && e.message) || last; }
    }
    return { ok: false, message: last };
  });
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
