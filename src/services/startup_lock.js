// 启动 PIN 仅限制应用界面访问，不加密账号或设备文件。
// 使用系统熵源及 PBKDF2-HMAC-SHA256；存储失败必须显式报错，不能回退为未上锁。
import { pbkdf2Async } from '@noble/hashes/pbkdf2';
import { sha256 } from '@noble/hashes/sha256';

export const LOCK_KEY = 'bili_startup_lock_v1';
const ITERATIONS = 20000;
let unlockedInSession = false;

function bytes(text) {
  const result = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) result[i] = text.charCodeAt(i);
  return result;
}
function hex(data) {
  let out = '';
  for (let i = 0; i < data.length; i++) out += ('0' + data[i].toString(16)).slice(-2);
  return out;
}
function checkPin(pin) { return typeof pin === 'string' && /^\d{6}$/.test(pin); }
function storageApi(override) {
  const api = override || (typeof $falcon !== 'undefined' && $falcon.jsapi && $falcon.jsapi.storage);
  if (!api || typeof api.getStorage !== 'function' || typeof api.setStorage !== 'function') throw new Error('存储不可用');
  return api;
}
function withTimeout(promise) {
  let timer;
  return Promise.race([
    Promise.resolve(promise),
    new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('存储超时')), 5000); })
  ]).then((v) => { clearTimeout(timer); return v; }, (e) => { clearTimeout(timer); throw e; });
}
function storageValue(result) {
  if (!result || typeof result !== 'object' || typeof result.data !== 'string') throw new Error('存储读取失败');
  if ((typeof result.error === 'number' && result.error !== 0) || (typeof result.code === 'number' && result.code !== 0)) throw new Error('存储读取失败');
  return result.data;
}
export async function readLock(override) {
  const api = storageApi(override);
  const raw = storageValue(await withTimeout(api.getStorage({ key: LOCK_KEY })));
  if (!raw) return { enabled: false };
  let record;
  try { record = JSON.parse(raw); } catch (_) { throw new Error('密码锁配置损坏'); }
  if (!record || record.version !== 1 || typeof record.enabled !== 'boolean') throw new Error('密码锁配置损坏');
  if (!record.enabled) return { enabled: false };
  if (record.iterations !== ITERATIONS || !/^[0-9a-f]{32}$/.test(record.salt || '') || !/^[0-9a-f]{64}$/.test(record.hash || '')) throw new Error('密码锁配置损坏');
  return record;
}
async function writeRecord(record, override) {
  const api = storageApi(override);
  const raw = JSON.stringify(record);
  const result = await withTimeout(api.setStorage({ key: LOCK_KEY, data: raw }));
  if (result && ((typeof result.error === 'number' && result.error !== 0) || (typeof result.code === 'number' && result.code !== 0))) throw new Error('密码锁保存失败');
  const stored = storageValue(await withTimeout(api.getStorage({ key: LOCK_KEY })));
  if (stored !== raw) throw new Error('密码锁未能持久保存');
}
async function derive(pin, salt) {
  if (!checkPin(pin)) throw new Error('密码必须为六位数字');
  const result = await pbkdf2Async(sha256, bytes(pin), bytes('pilipala-pin-v1:' + salt), { c: ITERATIONS, dkLen: 32, asyncTick: 20 });
  return hex(result);
}
export async function createLockRecord(pin, salt) {
  if (!/^[0-9a-f]{32}$/.test(salt || '')) throw new Error('安全随机数不可用');
  return { version: 1, enabled: true, iterations: ITERATIONS, salt, hash: await derive(pin, salt) };
}
export async function randomLockSalt() {
  const module = await import('httpjson');
  const random = module.randomHex || (module.default && module.default.randomHex);
  if (typeof random !== 'function') throw new Error('请更新原生组件以启用密码锁');
  const salt = random();
  if (typeof salt !== 'string' || !/^[0-9a-f]{32}$/.test(salt)) throw new Error('安全随机数不可用');
  return salt;
}
export async function verifyLock(pin, record) {
  if (!record || !record.enabled || !checkPin(pin)) return false;
  const hash = await derive(pin, record.salt);
  let difference = hash.length ^ record.hash.length;
  for (let i = 0; i < hash.length; i++) difference |= hash.charCodeAt(i) ^ record.hash.charCodeAt(i);
  return difference === 0;
}
export async function enableLock(pin, override) {
  const salt = await randomLockSalt();
  const record = await createLockRecord(pin, salt);
  await writeRecord(record, override);
  return record;
}
export async function disableLock(override) {
  await writeRecord({ version: 1, enabled: false }, override);
  return { enabled: false };
}
export function unlockSession() { unlockedInSession = true; }
export function isSessionUnlocked() { return unlockedInSession; }
