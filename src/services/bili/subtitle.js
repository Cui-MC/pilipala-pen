// CC 字幕：/x/player/wbi/v2 的 subtitle 列表 → 字幕 JSON（body:[{from,to,content}]）→ 当前时刻文本。
// 字幕面板在 UI 层显示（视频帧由 native 直写 framebuffer，UI 带不压画面）。
const BV = /^BV[0-9A-Za-z]{10}$/;

export function cleanSubtitleUrl(url) {
  let u = String(url || '').trim();
  if (!u) return '';
  if (u.indexOf('//') === 0) u = 'https:' + u;
  return /^https?:\/\//i.test(u) ? u : '';
}

export function normalizeSubtitles(list) {
  const out = [];
  if (!Array.isArray(list)) return out;
  for (let i = 0; i < list.length; i++) {
    const it = list[i] || {};
    const url = cleanSubtitleUrl(it.subtitle_url || it.url);
    if (!url) continue;
    out.push({
      id: Number(it.id) || 0,
      lan: String(it.lan || ''),
      lanDoc: String(it.lan_doc || it.lanDoc || it.lan || ''),
      url: url
    });
  }
  return out;
}

// 中文字幕优先：记住的语言 key（lan）> zh-CN/简体/中文/中字 > 自动生成的中文；其余语言兜底。
export function pickSubtitle(items, preferredKey) {
  if (!Array.isArray(items) || !items.length) return null;
  const pref = String(preferredKey || '');
  if (pref) {
    for (let i = 0; i < items.length; i++) {
      const it = items[i] || {};
      if (String(it.lan || '') === pref || String(it.id || '') === pref) return it;
    }
  }
  let best = null;
  let bestScore = -1;
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const lan = String(it.lan || '').toLowerCase();
    const doc = String(it.lanDoc || '');
    let score = 0;
    if (lan === 'zh-cn' || lan === 'zh-hans') score = 5;
    else if (/^ai-zh/.test(lan) || /自动生成/.test(doc) && /中文|简体|中字/.test(doc)) score = 4;
    else if (/^zh/.test(lan) || /中文|简体|繁体|中字/.test(doc)) score = 3;
    else if (/en/.test(lan)) score = 1;
    if (score > bestScore) { bestScore = score; best = it; }
  }
  return best;
}

export async function fetchVideoSubtitles(client, bvid, cid) {
  if (!BV.test(bvid || '')) return { ok: false, stage: 'param', message: '稿件标识不合法' };
  const c = Number(cid) || 0;
  if (!(c > 0)) return { ok: false, stage: 'param', message: '缺少分P信息' };
  const r = await client.signedRequest('/x/player/wbi/v2', { bvid: bvid, cid: c });
  if (!r.ok) return r;
  const sub = (r.data && r.data.subtitle) || {};
  const items = normalizeSubtitles(sub.subtitles || []);
  return { ok: true, items: items, allowSubmit: !!sub.allow_submit };
}

export function normalizeSubtitleBody(raw) {
  const list = raw && Array.isArray(raw.body) ? raw.body : [];
  const out = [];
  for (let i = 0; i < list.length; i++) {
    const it = list[i] || {};
    const from = Math.round(Number(it.from) * 1000);
    const to = Math.round(Number(it.to) * 1000);
    const content = String(it.content || '').replace(/\r?\n/g, ' ').trim();
    if (!content || !(to > from) || !(from >= 0)) continue;
    out.push({ from: from, to: to, content: content });
  }
  out.sort((a, b) => a.from - b.from || a.to - b.to);
  return out;
}

export async function fetchSubtitleBody(client, url) {
  const u = cleanSubtitleUrl(url);
  if (!u) return { ok: false, stage: 'param', message: '字幕地址为空' };
  const r = await client.getText(u);
  if (!r.ok) return r;
  let raw = null;
  try {
    raw = JSON.parse(r.body);
  } catch (e) {
    return { ok: false, stage: 'parse', message: '字幕数据格式错误' };
  }
  return { ok: true, body: normalizeSubtitleBody(raw) };
}

// 当前时刻 ms 的字幕：二分找最后一个 from<=ms，向前最多退 4 条处理重叠。
export function subtitleAt(body, ms) {
  if (!Array.isArray(body) || !body.length) return '';
  const t = Number(ms) || 0;
  let lo = 0;
  let hi = body.length - 1;
  let ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (body[mid].from <= t) { ans = mid; lo = mid + 1; }
    else hi = mid - 1;
  }
  for (let i = ans; i >= 0 && i >= ans - 4; i--) {
    if (body[i].from <= t && t < body[i].to) return body[i].content;
  }
  return '';
}
