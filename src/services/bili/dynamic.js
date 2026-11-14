import { normalizeCover } from '../feed.js';

function parseItem(it) {
  if (!it || typeof it !== 'object') return null;
  const m = it.modules || {};
  const a = m.module_author || {};
  const dyn = m.module_dynamic || {};
  const desc = dyn.desc && typeof dyn.desc.text === 'string' ? dyn.desc.text : '';
  const arch = dyn.major && dyn.major.archive;
  return {
    id: String(it.id_str || it.id || ''),
    name: typeof a.name === 'string' ? a.name : '',
    face: typeof a.face === 'string' ? a.face : '',
    time: typeof a.pub_time === 'string' ? a.pub_time : '',
    text: desc.slice(0, 300),
    bvid: arch && typeof arch.bvid === 'string' ? arch.bvid : '',
    title: arch && typeof arch.title === 'string' ? arch.title : '',
    cover: arch ? normalizeCover(arch.cover || '') : '',
    duration: arch && typeof arch.duration_text === 'string' ? arch.duration_text : ''
  };
}

export async function fetchDynamicFeed(client, offset) {
  const q = { type: 'all' };
  if (offset) q.offset = String(offset);
  const r = await client.request('/x/polymer/web-dynamic/v1/feed/all', q);
  if (!r.ok) return r;
  const d = r.data || {};
  const items = (Array.isArray(d.items) ? d.items : []).map(parseItem).filter(Boolean).slice(0, 20);
  return { ok: true, items, offset: String(d.offset || ''), hasMore: !!d.has_more };
}
