// Local watch-later queue: deliberately not Bilibili account/cloud synchronization.
import { getJson, setJson } from './storage.js';
import { normalizeHistory } from './history.js';
const KEY = 'bili_watchlater';
export function normalizeWatchLater(raw) {
  return normalizeHistory({ version: 1, items: Array.isArray(raw) ? raw : [] }).items;
}
export function toggleWatchLater(list, item) {
  const clean = normalizeWatchLater(list);
  if (!item || !/^BV[0-9A-Za-z]{10}$/.test(item.bvid || '')) return clean;
  if (clean.some(it => it.bvid === item.bvid)) return clean.filter(it => it.bvid !== item.bvid);
  return normalizeWatchLater([item].concat(clean));
}
export async function loadWatchLater() { return normalizeWatchLater(await getJson(KEY, [])); }
export function saveWatchLater(list) { return setJson(KEY, normalizeWatchLater(list)); }
