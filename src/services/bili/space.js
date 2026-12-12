// 用户空间（UP 主页）数据层：资料 + 投稿视频分页。
// 事实来源：bilibili-API-collect（/x/space/wbi/acc/info、/x/space/wbi/arc/search，
// 均需 WBI 签名）；BACNext openapi/main.json 只收录 acc/info，arc/search 以 API-collect 为准。
// 纯函数归一化，client 可注入，单测不碰网络。

import { API } from './piliplus_api.js';
import { normalizeCover, stripHtml } from '../feed.js';

export const SPACE_PAGE_SIZE = 10;
const BV_RE = /^BV[0-9A-Za-z]{10}$/;

function num(v) {
  const n = Math.floor(Number(v));
  return isFinite(n) && n > 0 ? n : 0;
}

// 2026-10-04 → "2026-10-04"；0 → ''
export function formatDate(sec) {
  const n = Math.floor(Number(sec));
  if (!(n > 0)) return '';
  const d = new Date(n * 1000);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return d.getFullYear() + '-' + mm + '-' + dd;
}

// acc/info → { mid, name, face, sign, level, fans, following, archives, likes } | null
export function normalizeSpaceUser(d) {
  if (!d || typeof d !== 'object') return null;
  const mid = num(d.mid);
  if (!(mid > 0)) return null;
  const stat = d.stat || {};
  const name = typeof d.name === 'string' && d.name.trim() ? d.name.trim() : 'UP' + mid;
  return {
    mid: mid,
    name: name,
    face: normalizeCover(d.face || ''),
    sign: stripHtml(d.sign || '').slice(0, 80),
    level: Math.max(0, Math.min(6, Math.floor(Number(d.level) || 0))),
    fans: num(d.fans) || num(d.follower) || num(stat.follower),
    following: num(d.following) || num(d.attention) || num(stat.attention),
    archives: num(d.archive_count) || num(stat.archive),
    likes: num(d.likes) || num(stat.like)
  };
}

// arc/search 的 vlist[] → 列表条目（字段名对齐 feed 的 VideoItem）
export function normalizeSpaceVideo(raw, mid) {
  if (!raw || typeof raw !== 'object') return null;
  const bvid = typeof raw.bvid === 'string' ? raw.bvid : '';
  if (!BV_RE.test(bvid)) return null;
  const created = num(raw.created);
  return {
    kind: 'video',
    bvid: bvid,
    cid: 0,
    mid: num(raw.mid) || num(mid),
    title: stripHtml(raw.title) || '未命名',
    cover: normalizeCover(raw.pic || ''),
    created: created,
    date: formatDate(created),
    duration: typeof raw.length === 'string' ? raw.length.trim() : '',
    durationSec: parseLength(raw.length),
    view: num(raw.play),
    comment: num(raw.comment),
    up: stripHtml(raw.author) || ''
  };
}

// "03:44" / "1:02:03" → 秒；无法解析 → 0
export function parseLength(s) {
  const parts = String(s == null ? '' : s).split(':');
  if (!parts.length || parts.length > 3 || parts.some((p) => p === '' || !/^\d+$/.test(p))) return 0;
  let sec = 0;
  for (let i = 0; i < parts.length; i++) sec = sec * 60 + Number(parts[i]);
  return sec;
}

export async function fetchSpaceInfo(client, mid) {
  const id = num(mid);
  if (!(id > 0)) return { ok: false, message: '缺少用户 id' };
  const r = await client.signedRequest(API.spaceInfo, { mid: id });
  if (!r || !r.ok) return r || { ok: false, message: '用户信息请求失败' };
  const user = normalizeSpaceUser(r.data);
  if (!user) return { ok: false, message: '用户信息缺失或已注销' };
  return { ok: true, user: user, ms: r.ms };
}

export async function fetchSpaceVideos(client, mid, page) {
  const id = num(mid);
  if (!(id > 0)) return { ok: false, message: '缺少用户 id' };
  const pn = Math.max(1, Math.floor(Number(page) || 1));
  const r = await client.signedRequest(API.spaceArc, {
    mid: id,
    ps: SPACE_PAGE_SIZE,
    pn: pn,
    order: 'pubdate',
    platform: 'web',
    web_location: 1550101
  });
  if (!r || !r.ok) return r || { ok: false, message: '投稿列表请求失败' };
  const d = r.data || {};
  const rawList = d.list && Array.isArray(d.list.vlist) ? d.list.vlist : [];
  const items = rawList.map((raw) => normalizeSpaceVideo(raw, id)).filter(Boolean);
  const count = num(d.page && d.page.count);
  const noMore = items.length === 0 || (count > 0 && pn * SPACE_PAGE_SIZE >= count);
  return { ok: true, items: items, page: pn, count: count, noMore: noMore, ms: r.ms };
}
