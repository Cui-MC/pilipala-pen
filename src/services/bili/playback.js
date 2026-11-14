import { buildSignedQuery } from './wbi.js';

// 与参考项目 PlayerApi.getViewPoints 使用同一接口；章节时间单位为秒。
export async function fetchChapters(client, mixinKey, bvid, cid) {
  if (!/^BV[0-9A-Za-z]{10}$/.test(bvid || '') || !(Number(cid) > 0) || !/^[0-9a-f]{32}$/.test(mixinKey || '')) {
    return { ok: false, stage: 'param', message: '章节请求参数无效' };
  }
  const query = buildSignedQuery({ bvid: bvid, cid: Number(cid) }, mixinKey, Math.floor(Date.now() / 1000));
  const res = await client.request('/x/player/wbi/v2', query);
  if (!res.ok) return res;
  const raw = res.data && res.data.view_points;
  const items = [];
  (Array.isArray(raw) ? raw : []).slice(0, 100).forEach((p) => {
    if (!p || typeof p.content !== 'string' || !p.content.trim()) return;
    const from = Number(p.from);
    if (!isFinite(from) || from < 0) return;
    items.push({ title: p.content.trim(), positionMs: Math.floor(from * 1000) });
  });
  items.sort((a, b) => a.positionMs - b.positionMs);
  return { ok: true, items: items };
}
