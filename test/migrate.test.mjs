import assert from 'node:assert/strict';
import { test } from 'node:test';
import { importLegacy } from '../src/services/migrate.js';

function storage(initial = {}, rejectKey = '') {
  const disk = new Map(Object.entries(initial));
  globalThis.$falcon = { jsapi: { storage: {
    async getStorage({ key }) { return disk.has(key) ? { data: disk.get(key) } : { error: 3 }; },
    async setStorage({ key, data }) { if (key !== rejectKey) disk.set(key, data); }
  } } };
  return disk;
}

const legacy = async () => ({ ok: true, data: {
  bili_theme: '"dark"', bili_history: '{"version":1,"items":[]}',
  bili_watchlater: '[]', bili_autotest: '{"enabled":true}'
} });

test('迁移只导入允许的缺失项，保留新应用已有数据', async () => {
  const disk = storage({ bili_theme: '"light"' });
  const result = await importLegacy(legacy);
  assert.equal(result.ok, true);
  assert.deepEqual(result.moved.sort(), ['bili_history', 'bili_watchlater']);
  assert.equal(disk.get('bili_theme'), '"light"');
  assert.equal(disk.has('bili_autotest'), false);
  assert.equal(JSON.parse(disk.get('bili_migrate')).ready, true);
});

test('存储未持久化时不标记迁移成功', async () => {
  const disk = storage({}, 'bili_history');
  const result = await importLegacy(legacy);
  assert.equal(result.ok, false);
  assert.equal(disk.has('bili_migrate'), false);
});
