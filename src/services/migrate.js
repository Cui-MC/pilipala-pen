import { getJson, importJsonIfMissing, normalizeLiveAddr } from './storage.js';
import { getPlayerModule } from './player.js';

export const MIGRATE_KEY = 'bili_migrate';
export const MIGRATE_FROM_APPID = '8002026091900004';
export const MIGRATE_TO_APPID = '8002026121400001';

const MIGRATED_KEYS = [
  'bvp_session', 'bili_accounts_v1', 'bili_mode', 'bili_history',
  'bili_watchlater', 'bili_library', 'bili_offline_v1',
  'bvp_settings', 'bvp_live', 'bili_theme'
];

// 启动时可能已写入全默认的直播设置：地址为空的 bvp_live 视同缺失。
const noLiveAddr = (live) => !normalizeLiveAddr(live && live.addr);

export async function getMigrateState() {
  const v = await getJson(MIGRATE_KEY, null);
  return v && v.ready ? v : null;
}

async function readLegacyPreferences() {
  const m = await getPlayerModule();
  if (!m || typeof m.readLegacyPreferences !== 'function') {
    return { ok: false, message: '当前安装包不支持笔端迁移' };
  }
  const r = m.readLegacyPreferences();
  if (!r || !r.ok) return { ok: false, message: (r && r.error) || '读取旧版数据失败' };
  try { return { ok: true, data: JSON.parse(r.data) }; }
  catch (e) { return { ok: false, message: '旧版数据不是有效 JSON' }; }
}

export async function importLegacy(readPreferences = readLegacyPreferences) {
  const moved = [];
  const kept = [];
  try {
    const read = await readPreferences();
    if (!read.ok) return read;
    const src = read.data;
    if (!src || typeof src !== 'object' || Array.isArray(src)) return { ok: false, message: '旧版数据格式无效' };
    for (const key of MIGRATED_KEYS) {
      if (typeof src[key] !== 'string') continue;
      let value;
      try { value = JSON.parse(src[key]); } catch (e) { continue; }
      if (value === null) continue;
      const isBlank = key === 'bvp_live' && !noLiveAddr(value) ? noLiveAddr : undefined;
      if (await importJsonIfMissing(key, value, isBlank)) moved.push(key);
      else kept.push(key);
    }
    if (!moved.length && !kept.length) return { ok: false, message: '没有可迁移的旧版数据' };
    await importJsonIfMissing(MIGRATE_KEY, {
      ready: true, at: Date.now(), from: MIGRATE_FROM_APPID, to: MIGRATE_TO_APPID, keys: moved, kept
    });
    return { ok: true, moved, kept };
  } catch (e) {
    return { ok: false, message: moved.length ? '部分数据已保存，其余未完成，可重试' : '迁移未完成，请重试' };
  }
}

export function migrateHint(state) {
  if (state && state.ready) {
    const n = Array.isArray(state.keys) ? state.keys.length : Number(state.count) || 0;
    return n ? '已导入 ' + n + ' 项。重新打开应用后生效。' : '已有数据已保留，无需重复迁移。';
  }
  return '在词典笔上导入旧版数据；新版已有的项目会保留。';
}
