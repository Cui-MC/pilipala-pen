// 本地稍后再看与隐私偏好；不向 B 站同步，不依赖登录。
import { getJson, updateJson } from './storage.js';
import { normalizeHistory } from './history.js';

export const LIBRARY_KEY = 'bili_library';
export const MAX_WATCH_LATER = 10;

export function normalizeLibrary(raw) {
  const value = raw && raw.version === 1 ? raw : {};
  return {
    version: 1,
    privateHistory: value.privateHistory === true,
    endMode: ['stop', 'loop', 'next'].indexOf(value.endMode) >= 0 ? value.endMode : 'stop',
    volume: typeof value.volume === 'number' && isFinite(value.volume) ? Math.max(0, Math.min(100, Math.round(value.volume))) : 100,
    zoom: [75, 100, 125, 150].indexOf(value.zoom) >= 0 ? value.zoom : 100,
    items: normalizeHistory({ version: 1, items: value.items }).items.slice(0, MAX_WATCH_LATER).map((item) => Object.assign({}, item, { source: 'watchlater', positionMs: 0 }))
  };
}

export function toggleWatchLater(library, item) {
  const clean = normalizeLibrary(library);
  const video = normalizeHistory({ version: 1, items: [item] }).items[0];
  if (!video || (item && item.live)) return { library: clean, message: '仅支持普通视频' };
  const exists = clean.items.some((x) => x.bvid === video.bvid);
  if (exists) {
    clean.items = clean.items.filter((x) => x.bvid !== video.bvid);
    return { library: clean, message: '已移出稍后再看' };
  }
  if (clean.items.length >= MAX_WATCH_LATER) {
    return { library: clean, message: '稍后再看已满（10条），请先移除视频' };
  }
  video.source = 'watchlater';
  video.positionMs = 0;
  clean.items.unshift(video);
  return { library: clean, message: '已加入本地稍后再看' };
}

export async function loadLibrary() {
  return normalizeLibrary(await getJson(LIBRARY_KEY, null));
}

// 只保存设置。稍后再看列表以存储为准（仅由 local_library.toggleLocalLater 改写），
// 否则页面内存里的旧列表会把已移除的条目写回去。
export function saveLibrary(library) {
  const next = normalizeLibrary(library);
  return updateJson(LIBRARY_KEY, (raw) => Object.assign(next, { items: raw && Array.isArray(raw.items) ? raw.items : [] }));
}
