// 旧 appid 数据迁移。
// Falcon 应用只能读写自身 appid 的 storage，无法直接读取旧 appid 的数据；
// 真实迁移由宿主侧 tools/migrate-appid.py 完成（adb 复制 preferences.json），
// 应用内负责展示迁移状态、引导与迁移后的重启提示。
import { getJson, setJson } from './storage.js';

export const MIGRATE_KEY = 'bili_migrate';
export const MIGRATE_FROM_APPID = '8002026091900004';
export const MIGRATE_TO_APPID = '8002026121400001';

// 会随迁移带走的用户数据键；tools/migrate-appid.py 的 MIGRATED_KEYS 与此保持一致。
export const MIGRATED_KEYS = [
  'bvp_session',
  'bili_accounts_v1',
  'bili_active_account',
  'bili_mode',
  'bili_history',
  'bili_watch_later',
  'bili_favorites',
  'bili_fav_folders',
  'bili_offline',
  'bili_offline_jobs',
  'bvp_settings',
  'bili_theme',
  'bili_search_recent'
];

export async function getMigrateState() {
  const v = await getJson(MIGRATE_KEY, null);
  return v && v.ready ? v : null;
}

export async function markMigrated(meta) {
  await setJson(MIGRATE_KEY, Object.assign({ ready: true, at: Date.now() }, meta || {}));
}

export async function clearMigrateState() {
  await setJson(MIGRATE_KEY, null);
}

export function migrateHint(state) {
  if (state && state.ready) {
    const n = Array.isArray(state.keys) ? state.keys.length : (Number(state.count) || 0);
    return '已从旧版迁移 ' + (n || '若干') + ' 项数据。重启应用后生效。';
  }
  return '迁移旧版（' + MIGRATE_FROM_APPID + '）的登录态与历史：在电脑上运行 python tools/migrate-appid.py';
}
