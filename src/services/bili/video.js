// 视频维度的补充信息：标签与实时在线人数。
const BV = /^BV[0-9A-Za-z]{10}$/;

export async function fetchVideoTags(client, bvid) {
  if (!BV.test(bvid || '')) return { ok: false, stage: 'param', message: '稿件标识不合法' };
  const r = await client.request('/x/web-interface/view/detail/tag', { bvid });
  if (!r.ok) return r;
  const list = Array.isArray(r.data) ? r.data : [];
  return {
    ok: true,
    items: list
      .map((t) => ({ id: Number(t.tag_id) || 0, name: String(t.tag_name || t.name || '').trim() }))
      .filter((t) => t.name)
      .slice(0, 20)
  };
}

export async function fetchVideoOnline(client, bvid, cid) {
  if (!BV.test(bvid || '')) return { ok: false, stage: 'param', message: '稿件标识不合法' };
  const r = await client.request('/x/player/online/total', { bvid, cid: Number(cid) || 0 });
  if (!r.ok) return r;
  const d = r.data || {};
  return { ok: true, total: Number(d.total) || 0, count: Number(d.count) || 0 };
}
