import { httpGet } from './net.js';

export const APP_VERSION = '1.0.3';
const REPO = 'Cui-MC/pilipala-pen';
const RAW = 'https://raw.githubusercontent.com/' + REPO + '/main/docs/assets/icons/';
// 词典笔到 GitHub raw 的 DNS 会被劫持到 127.0.0.1；这里准备多个镜像，按顺序尝试。
export const MIRRORS = [
  { name: 'GitHub API', api: 'https://api.github.com/repos/' + REPO + '/releases/latest' },
  { name: 'ghproxy.net', api: 'https://ghproxy.net/https://api.github.com/repos/' + REPO + '/releases/latest' },
  { name: 'ghfast.top', api: 'https://ghfast.top/https://api.github.com/repos/' + REPO + '/releases/latest' }
];
export const ICON_MIRRORS = [
  'https://ghproxy.net/https://raw.githubusercontent.com/' + REPO + '/main/docs/assets/icons/',
  'https://ghfast.top/https://raw.githubusercontent.com/' + REPO + '/main/docs/assets/icons/',
  'https://cdn.jsdelivr.net/gh/' + REPO + '@main/docs/assets/icons/'
];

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

export async function fetchLatestRelease() {
  let last = '网络请求失败';
  for (const m of MIRRORS) {
    let r;
    try {
      r = await httpGet(m.api, { headers: { 'User-Agent': 'pilipala-pen', Accept: 'application/vnd.github+json' }, timeout: 12000 });
    } catch (e) { last = (e && e.message) || last; continue; }
    if (!r || r.statusCode !== 200) { last = '请求失败（' + ((r && r.statusCode) || 0) + '）'; continue; }
    let j;
    try { j = JSON.parse(r.body || '{}'); } catch (e) { last = '响应解析失败'; continue; }
    if (!j || !j.tag_name) { last = '未找到发布版本'; continue; }
    return {
      ok: true, mirror: m.name, tag: String(j.tag_name || ''), name: String(j.name || ''),
      url: String(j.html_url || ''), notes: String(j.body || ''),
      assets: (Array.isArray(j.assets) ? j.assets : []).map((a) => ({
        name: String(a.name || ''), url: String(a.browser_download_url || ''), size: Number(a.size) || 0
      }))
    };
  }
  return { ok: false, message: last };
}
