// 用户空间（UP 主页）数据层：资料 + 投稿视频分页。
// 事实来源：bilibili-API-collect（/x/space/wbi/acc/info、/x/space/wbi/arc/search，
// 均需 WBI 签名）；BACNext openapi/main.json 只收录 acc/info，arc/search 以 API-collect 为准。
// 纯函数归一化，client 可注入，单测不碰网络。

import { API } from './piliplus_api.js';
import { normalizeCover, stripHtml } from '../feed.js';

export const SPACE_PAGE_SIZE = 10;
const BV_RE = /^BV[0-9A-Za-z]{10}$/;

// 空间页标签：动态 / 最新 / 最多收藏 / 观看历史（观看历史仅自己的空间显示）
export const SPACE_TABS = [
  { id: 'dynamic', label: '动态' },
  { id: 'pubdate', label: '最新' },
  { id: 'stow', label: '最多收藏' },
  { id: 'history', label: '观看历史' }
];

// 投稿排序：pubdate 最新 / stow 最多收藏
export function normalizeSpaceOrder(order) {
  return order === 'stow' ? 'stow' : 'pubdate';
}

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

export async function fetchSpaceVideos(client, mid, page, order) {
  const id = num(mid);
  if (!(id > 0)) return { ok: false, message: '缺少用户 id' };
  const pn = Math.max(1, Math.floor(Number(page) || 1));
  const r = await client.signedRequest(API.spaceArc, {
    mid: id,
    ps: SPACE_PAGE_SIZE,
    pn: pn,
    order: normalizeSpaceOrder(order),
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

// 空间动态条目：视频动态带 bvid 可播放，文字/图文动态只显示标题与封面。
export function normalizeSpaceDynamic(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const mods = raw.modules || {};
  const author = mods.module_author || {};
  const dyn = mods.module_dynamic || {};
  const major = dyn.major || {};
  const orig = raw.orig || null;
  const origMods = orig && orig.modules ? orig.modules : {};
  const origDyn = origMods.module_dynamic || {};
  const origMajor = origDyn.major || {};
  const arc = major.archive || origMajor.archive || null;
  const descText = stripHtml((dyn.desc && dyn.desc.text) || (origDyn.desc && origDyn.desc.text) || '').slice(0, 120);
  const up = stripHtml(author.name || '');
  const time = typeof author.pub_time === 'string' ? author.pub_time : '';
  if (arc && typeof arc === 'object') {
    const bvid = typeof arc.bvid === 'string' ? arc.bvid.trim() : '';
    if (BV_RE.test(bvid)) {
      return {
        kind: 'video',
        bvid: bvid,
        title: stripHtml(arc.title || '') || descText || '动态视频',
        cover: normalizeCover(arc.cover || ''),
        up: up,
        time: time,
        duration: typeof arc.duration_text === 'string' ? arc.duration_text : '',
        durationSec: parseLength(arc.duration_text)
      };
    }
  }
  const opus = major.opus || origMajor.opus || null;
  const art = major.article || origMajor.article || null;
  const opusTitle = opus ? stripHtml(opus.title || '') : (art ? stripHtml(art.title || '') : '');
  let pic = '';
  if (opus && Array.isArray(opus.pics) && opus.pics[0]) pic = opus.pics[0].url || '';
  else if (art && Array.isArray(art.covers) && art.covers[0]) pic = art.covers[0];
  else if (author.face) pic = author.face;
  const title = opusTitle || descText;
  if (!title && !pic) return null;
  return {
    kind: 'dynamic',
    bvid: '',
    title: title || '发布了一条动态',
    cover: normalizeCover(pic || ''),
    up: up,
    time: time,
    duration: '',
    durationSec: 0
  };
}

// 空间动态分页（/x/polymer/web-dynamic/v1/feed/space，offset 游标）
export async function fetchSpaceDynamics(client, mid, offset) {
  const id = num(mid);
  if (!(id > 0)) return { ok: false, message: '缺少用户 id' };
  const q = { host_mid: id, timezone_offset: -480 };
  if (offset) q.offset = String(offset);
  const r = await client.request(API.spaceDynamic, q);
  if (!r || !r.ok) return r || { ok: false, message: '动态请求失败' };
  const d = r.data || {};
  const rawList = Array.isArray(d.items) ? d.items : [];
  const items = rawList.map(normalizeSpaceDynamic).filter(Boolean);
  const off = String(d.offset || '');
  return { ok: true, items: items, offset: off, noMore: !d.has_more || !off || items.length === 0 };
}
