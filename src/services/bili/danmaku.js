// 弹幕：B 站 /x/v2/dm/web/seg.so 分段接口（6 分钟/段，protobuf，未压缩）。
// 只保留可绘制的弹幕：滚动 1-3、底部 4、顶部 5、逆向 6；高级/代码/BAS（7-9）忽略。
// 本文件只做解析/归一化/拉取，绘制在原生层（player.c + danmaku.c）。

const SEG_SEC = 360;
const MAX_ITEMS = 12000;
const MAX_TEXT = 200;

function readVarint(b, pos) {
  let v = 0, mul = 1, i = pos;
  while (i < b.length) {
    const c = b[i++];
    v += (c & 0x7f) * mul;
    if (!(c & 0x80)) return [v, i];
    mul *= 128;
    if (i - pos > 9) break;
  }
  return [0, i];
}

function readBytes(b, pos) {
  const r = readVarint(b, pos);
  const len = r[0], start = r[1];
  const end = Math.min(b.length, start + len);
  return [b.subarray(start, end), end];
}

function utf8Decode(bytes) {
  if (typeof TextDecoder !== 'undefined') {
    try { return new TextDecoder('utf-8').decode(bytes); } catch (e) {}
  }
  let s = '';
  for (let i = 0; i < bytes.length; i++) {
    const c = bytes[i];
    if (c < 0x80) s += String.fromCharCode(c);
    else if (c >= 0xc0 && c < 0xe0 && i + 1 < bytes.length) {
      s += String.fromCharCode(((c & 0x1f) << 6) | (bytes[++i] & 0x3f));
    } else if (c >= 0xe0 && c < 0xf0 && i + 2 < bytes.length) {
      s += String.fromCharCode(((c & 0x0f) << 12) | ((bytes[++i] & 0x3f) << 6) | (bytes[++i] & 0x3f));
    } else if (c >= 0xf0 && c < 0xf8 && i + 3 < bytes.length) {
      let cp = ((c & 0x07) << 18) | ((bytes[++i] & 0x3f) << 12) | ((bytes[++i] & 0x3f) << 6) | (bytes[++i] & 0x3f);
      cp -= 0x10000;
      s += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff));
    } else s += '?';
  }
  return s;
}

function skipField(b, pos, wire) {
  if (wire === 0) { return readVarint(b, pos)[1]; }
  if (wire === 1) return pos + 8;
  if (wire === 2) return readBytes(b, pos)[1];
  if (wire === 5) return pos + 4;
  return b.length;
}

function parseElem(b) {
  const item = { timeMs: 0, mode: 1, fontSize: 25, color: 0xffffff, text: '' };
  let pos = 0;
  while (pos < b.length) {
    const r = readVarint(b, pos);
    const tag = r[0];
    pos = r[1];
    const field = Math.floor(tag / 8);
    const wire = tag & 7;
    if (wire === 0) {
      const v = readVarint(b, pos);
      pos = v[1];
      const n = v[0];
      if (field === 2) item.timeMs = n;
      else if (field === 3) item.mode = n;
      else if (field === 4) item.fontSize = n;
      else if (field === 5) item.color = n;
    } else if (wire === 2) {
      const r2 = readBytes(b, pos);
      pos = r2[1];
      if (field === 7) item.text = utf8Decode(r2[0]);
    } else {
      const np = skipField(b, pos, wire);
      if (np <= pos) break;
      pos = np;
    }
  }
  return item;
}

// 解析一个 seg.so 段（ArrayBuffer / Uint8Array）→ 原始弹幕数组。
export function parseDanmakuSeg(input) {
  let b;
  if (input instanceof Uint8Array) b = input;
  else if (input && typeof input.byteLength === 'number') b = new Uint8Array(input);
  else return [];
  const out = [];
  let pos = 0;
  while (pos < b.length) {
    const r = readVarint(b, pos);
    const tag = r[0];
    pos = r[1];
    const field = Math.floor(tag / 8);
    const wire = tag & 7;
    if (wire === 2) {
      const r2 = readBytes(b, pos);
      pos = r2[1];
      if (field === 1) {
        const it = parseElem(r2[0]);
        if (it.text) out.push(it);
        if (out.length >= MAX_ITEMS) break;
      }
    } else {
      const np = skipField(b, pos, wire);
      if (np <= pos) break;
      pos = np;
    }
  }
  return out;
}

function clampInt(v, lo, hi, dflt) {
  let n = parseInt(v, 10);
  if (!isFinite(n) || isNaN(n)) n = dflt;
  if (n < lo) n = lo;
  if (n > hi) n = hi;
  return n;
}

// 归一化：过滤/裁剪/排序/限数。
export function normalizeDanmaku(list) {
  const out = [];
  const src = list || [];
  for (let i = 0; i < src.length; i++) {
    const it = src[i] || {};
    let text = String(it.text === undefined || it.text === null ? '' : it.text);
    text = text.replace(/[\t\r\n]+/g, ' ').trim();
    if (!text) continue;
    if (text.length > MAX_TEXT) text = text.slice(0, MAX_TEXT);
    const mode = parseInt(it.mode, 10);
    if (!(mode >= 1 && mode <= 6)) continue;
    let t = parseInt(it.timeMs, 10);
    if (!isFinite(t) || isNaN(t) || t < 0) continue;
    out.push({
      timeMs: t,
      mode: mode,
      fontSize: clampInt(it.fontSize, 12, 40, 25),
      color: clampInt(it.color, 0, 0xffffff, 0xffffff),
      text: text
    });
  }
  out.sort(function (a, b) { return a.timeMs - b.timeMs; });
  return out.slice(0, MAX_ITEMS);
}

// 原生层时间线文本：每行 "timeMs\tmode\tcolor\tfontSize\ttext"。
export function buildDanmakuText(items) {
  const arr = items || [];
  const lines = [];
  for (let i = 0; i < arr.length; i++) {
    const x = arr[i];
    lines.push(x.timeMs + '\t' + x.mode + '\t' + x.color + '\t' + x.fontSize + '\t' + x.text);
  }
  return lines.join('\n');
}

export function segmentCount(durationSec) {
  const d = Number(durationSec) || 0;
  if (d <= 0) return 1;
  return Math.max(1, Math.ceil(d / SEG_SEC));
}

export function danmakuSegmentUrl(cid, aid, index) {
  return 'https://api.bilibili.com/x/v2/dm/web/seg.so?type=1&oid=' + encodeURIComponent(cid) +
    '&pid=' + encodeURIComponent(aid) + '&segment_index=' + encodeURIComponent(index);
}

function toBytes(body) {
  if (!body) return null;
  if (body instanceof Uint8Array) return body;
  if (typeof ArrayBuffer !== 'undefined' && body instanceof ArrayBuffer) return new Uint8Array(body);
  if (body.buffer && typeof body.byteLength === 'number') {
    return new Uint8Array(body.buffer, body.byteOffset || 0, body.byteLength);
  }
  return null;
}

// 拉取所有分段并合并。部分段失败时返回已取得的弹幕（failed 计数）。
export async function fetchDanmakuSegments(client, aid, cid, durationSec) {
  if (!client || typeof client.getBinary !== 'function') return { ok: false, error: 'NO_CLIENT', items: [], failed: 0 };
  if (!(aid > 0) || !(cid > 0)) return { ok: false, error: 'BAD_ARGS', items: [], failed: 0 };
  const n = segmentCount(durationSec);
  const all = [];
  const dbg = [];
  let failed = 0, okCount = 0;
  for (let i = 1; i <= n; i++) {
    let res;
    try { res = await client.getBinary(danmakuSegmentUrl(cid, aid, i), { timeout: 6000 }); }
    catch (e) { res = { ok: false }; }
    if (!res || !res.ok) { failed++; dbg.push({ seg: i, err: 'net' }); continue; }
    const bytes = toBytes(res.body);
    if (i <= 2) {
      let head = '';
      if (bytes) { for (let q = 0; q < bytes.length && q < 12; q++) head += (bytes[q] < 16 ? '0' : '') + bytes[q].toString(16); }
      dbg.push({ seg: i, st: res.httpStatus, len: res.body && res.body.byteLength, ctor: res.body && res.body.constructor && res.body.constructor.name, head: head });
    }
    if (!bytes || !bytes.length) { failed++; continue; }
    okCount++;
    const items = parseDanmakuSeg(bytes);
    for (let k = 0; k < items.length; k++) all.push(items[k]);
  }
  if (!okCount) return { ok: false, error: 'NET', items: [], failed: failed, segments: n, debug: dbg };
  return { ok: true, items: normalizeDanmaku(all), failed: failed, segments: n, debug: dbg };
}
