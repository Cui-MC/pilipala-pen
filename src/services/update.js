import { httpGet } from './net.js';
import { getJson, setJson } from './storage.js';

export const APP_VERSION = '1.0.3';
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
