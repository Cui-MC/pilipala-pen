import { normalizeCover, stripHtml } from '../feed.js';

const pageOf = (page) => Math.max(1, Math.floor(Number(page) || 1));
const invalid = () => ({ ok: false, stage: 'param', message: '账号或收藏夹参数无效' });

export async function fetchAccountStats(client) {
  const res = await client.request('/x/web-interface/nav/stat', {});
  if (!res.ok) return res;
  const d = res.data || {};
  return { ok: true, following: Number(d.following) || 0, follower: Number(d.follower) || 0, dynamic: Number(d.dynamic_count) || 0 };
}

export async function fetchFavoriteFolders(client, mid, page) {
  if (!(Number(mid) > 0)) return invalid();
  const pn = pageOf(page);
  const res = await client.request('/x/v3/fav/folder/created/list', { up_mid: Number(mid), pn: pn, ps: 20 });
  if (!res.ok) return res;
  const d = res.data || {};
  const list = Array.isArray(d.list) ? d.list : [];
  return {
    ok: true, page: pn, noMore: !d.has_more || !list.length,
    items: list.filter((f) => f && Number(f.id) > 0).map((f) => ({
      id: Number(f.id), title: stripHtml(f.title) || '收藏夹', count: Number(f.media_count) || 0,
      private: (Number(f.attr) & 1) === 1
    }))
  };
}

export async function fetchFavoriteVideos(client, folderId, page) {
  if (!(Number(folderId) > 0)) return invalid();
  const pn = pageOf(page);
  const res = await client.request('/x/v3/fav/resource/list', { media_id: Number(folderId), pn: pn, ps: 20, order: 'mtime', type: 0, platform: 'web' });
  if (!res.ok) return res;
  const d = res.data || {};
  const list = Array.isArray(d.medias) ? d.medias : [];
  return {
    ok: true, page: pn, noMore: !d.has_more || !list.length,
    items: list.filter((v) => v && Number(v.type) === 2 && /^BV[0-9A-Za-z]{10}$/.test(v.bvid || '') && (Number(v.attr) & 1) !== 1).map((v) => ({
      kind: 'video', bvid: v.bvid, cid: 0, title: stripHtml(v.title) || '未命名',
      cover: normalizeCover(v.cover || ''), up: v.upper && v.upper.name || '',
      durationSec: Number(v.duration) || 0, view: v.cnt_info && Number(v.cnt_info.play) || 0,
      source: 'favorites'
    }))
  };
}

// 播放页收藏选择器：rid 用 aid；fav_state 由服务器返回，支持明确添加/移除。
export async function fetchFavoriteStates(client, mid, aid) {
  if (!(Number(mid) > 0) || !(Number(aid) > 0)) return invalid();
  const res = await client.request('/x/v3/fav/folder/created/list-all', { up_mid: Number(mid), rid: Number(aid), type: 2 });
  if (!res.ok) return res;
  const list = res.data && res.data.list;
  return { ok: true, items: (Array.isArray(list) ? list : []).filter((f) => f && Number(f.id) > 0).slice(0, 100).map((f) => ({
    id: Number(f.id), title: stripHtml(f.title) || '收藏夹', selected: Number(f.fav_state) === 1
  })) };
}

export async function changeFavorite(client, aid, folderId, selected, csrf) {
  if (!(Number(aid) > 0) || !(Number(folderId) > 0) || !/^[0-9a-f]{32}$/i.test(csrf || '')) return invalid();
  return client.postForm('https://api.bilibili.com/x/v3/fav/resource/deal', {
    rid: Number(aid), type: 2, add_media_ids: selected ? String(folderId) : '',
    del_media_ids: selected ? '' : String(folderId), csrf: csrf
  });
}
