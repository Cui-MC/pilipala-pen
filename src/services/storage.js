// 存储 adapter（真机证据 youdao-x5-fw3.4.6，见 profiles/youdao-x5.md）——
//   getStorage({key}) → Promise<{data:string}>；setStorage({key, data}) 才落盘
//   （传 value/content 会落盘为空串；字符串形态 setStorage(k,v) 的 promise 永不 settle）
// 统一走对象形态 + 超时保护；失败时保留内存态。高频写入串行化。

const MEMORY = {};

export const KEYS = {
  // 会话痕迹：buvid3/buvid4（B 站风险控制所需的匿名身份，非登录凭据）
  session: 'bvp_session',
  // 目标稿件覆盖（默认有内置值，可在 storage 里改）
  settings: 'bvp_settings',
  // 播放历史（给「我的」页；schema 见 history.js）
  history: 'bili_history',
  // 自检开关（tools/seed_settings.js 预置，真机自动化用）
  autotest: 'bili_autotest',
  // 播放器开关记忆（弹幕 / CC / CC 语言），schema 见 index.vue savePlayerPrefs
  player: 'bili_player_prefs',
  // 直播设置 + 重定向解析缓存（schema 见下）
  live: 'bvp_live'
};

export const SESSION_SCHEMA_VERSION = 2;
export const SETTINGS_SCHEMA_VERSION = 1;
export const LIVE_SCHEMA_VERSION = 2;

function getSetPair(key) {
  const f = typeof $falcon !== 'undefined' ? $falcon : null;
  const s = f && f.jsapi && f.jsapi.storage;
  if (!s) return null;
  if (typeof s.getStorage === 'function' && typeof s.setStorage === 'function') {
    return {
      get: () => s.getStorage({ key: key }),
      set: (v) => s.setStorage({ key: key, data: v })
    };
  }
  return null;
}

export function normalizeStoredValue(result) {
  if (result == null) return '';
  if (typeof result === 'object') {
    if (typeof result.data === 'string') return result.data;
    if (typeof result.value === 'string') return result.value;
    return '';
  }
  return typeof result === 'string' ? result : '';
}

function withTimeout(p, ms) {
  let timer = 0;
  const timeout = new Promise((resolve) => {
    timer = setTimeout(() => resolve({ __timeout: true }), ms);
  });
  return Promise.race([p, timeout]).then((r) => {
    clearTimeout(timer);
    return r;
  });
}

// → {ok, value}。ok=false 表示读取失败（超时/异常/错误码）且内存无缓存，
//   与"键不存在"（ok=true, value=''）区分：读取失败时读改写调用方不得写入。
async function rawRead(key) {
  const cached = () => (typeof MEMORY[key] === 'string' ? MEMORY[key] : '');
  const failed = (why) => {
    if (typeof MEMORY[key] === 'string') return { ok: true, value: MEMORY[key] };
    logWarn('[storage] get ' + why + ': ' + key);
    return { ok: false, value: '' };
  };
  const pair = getSetPair(key);
  if (!pair) return { ok: true, value: cached() };
  try {
    const r = await withTimeout(pair.get(), 5000);
    if (r && r.__timeout) return failed('超时');
    const v = normalizeStoredValue(r);
    if (v) {
      // 读到的值必须同步进内存缓存，否则后续读取会拿到空值并反过来覆盖存储
      MEMORY[key] = v;
      return { ok: true, value: v };
    }
    // X7 的 getStorage 用 error: 3 表示键不存在。
    if (r && typeof r === 'object' && r.error !== 3 && (r.error || r.code)) return failed('失败');
    return { ok: true, value: cached() };
  } catch (e) {
    return e && e.error === 3 ? { ok: true, value: cached() } : failed('异常');
  }
}

async function rawGet(key) {
  return (await rawRead(key)).value;
}

// 仅供单测隔离用：清空内存回退缓存
export function resetStorageMemory() {
  for (const k of Object.keys(MEMORY)) delete MEMORY[k];
}

let writeChain = Promise.resolve();

// 只能在写入链内调用。→ 是否确认已写入持久存储（无持久存储的环境只写内存，视为成功）
async function persist(key, value) {
  MEMORY[key] = value;
  const pair = getSetPair(key);
  if (!pair) return true;
  try {
    await withTimeout(pair.set(value), 3000);
    const back = await withTimeout(pair.get(), 3000);
    if (back && !back.__timeout && normalizeStoredValue(back) === value) return true;
    logWarn('[storage] 写入未持久化: ' + key);
  } catch (e) {
    logWarn('[storage] set 异常: ' + (e && e.message));
  }
  return false;
}

function rawSet(key, value) {
  const run = () => persist(key, value);
  writeChain = writeChain.then(run, run);
  return writeChain;
}

// 迁移必须确认写到持久存储，不能把内存回退算作成功。
// isBlank(已有值)：已有内容只是占位默认值时返回 true，视同缺失。
export function importJsonIfMissing(key, value, isBlank) {
  const run = async () => {
    const pair = getSetPair(key);
    if (!pair) throw new Error('持久存储不可用');
    const before = await withTimeout(pair.get(), 5000);
    if (!before || before.__timeout) throw new Error('读取新应用数据失败');
    const existing = normalizeStoredValue(before);
    if (existing) {
      if (!(isBlank && isBlank(parseStored(key, existing, null)))) return false;
    } else if ((before.error && before.error !== 3) || before.code) {
      // X7 的 getStorage 用 error: 3 表示键不存在。
      throw new Error('读取新应用数据失败');
    }
    const encoded = JSON.stringify(value);
    const written = await withTimeout(pair.set(encoded), 3000);
    if (written && (written.__timeout || written.error || written.code)) throw new Error('迁移写入失败');
    const after = await withTimeout(pair.get(), 3000);
    if (!after || after.__timeout || after.error || after.code || normalizeStoredValue(after) !== encoded) {
      throw new Error('无法确认迁移数据已保存');
    }
    MEMORY[key] = encoded;
    return true;
  };
  const result = writeChain.then(run, run);
  writeChain = result.catch(() => {});
  return result;
}

export function logWarn(msg) {
  // 设备日志只落 console.warn/error（console.log 不落盘）
  try {
    console.warn(msg);
  } catch (e) {
    /* 忽略 */
  }
}

function parseStored(key, raw, fallback) {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch (e) {
    logWarn('[storage] JSON 损坏: ' + key);
    return fallback;
  }
}

export async function getJson(key, fallback) {
  return parseStored(key, await rawGet(key), fallback);
}

// → {ok, value}：ok=false 表示读取失败（不是"没有数据"）
export async function readJson(key) {
  const read = await rawRead(key);
  return { ok: read.ok, value: parseStored(key, read.value, null) };
}

// 串行读改写（挂在写入链上，并发修改不会互相覆盖）。
// fn(当前值|null) 返回新值；返回 undefined 表示不写。读取失败时不调用 fn、不写入。
// → {ok, value}
export function updateJson(key, fn) {
  const run = async () => {
    const read = await rawRead(key);
    if (!read.ok) return { ok: false };
    const current = parseStored(key, read.value, null);
    const next = fn(current);
    if (next === undefined) return { ok: true, value: current };
    return { ok: await persist(key, JSON.stringify(next)), value: next };
  };
  const result = writeChain.then(run, run);
  writeChain = result.catch(() => {});
  return result;
}

export function setJson(key, obj) {
  return rawSet(key, JSON.stringify(obj));
}

export async function getString(key, fallback) {
  const raw = await rawGet(key);
  return raw || fallback;
}

export function setString(key, value) {
  return rawSet(key, String(value == null ? '' : value));
}

export function memoryPeek(key) {
  return typeof MEMORY[key] === 'string' ? MEMORY[key] : '';
}

// ---- 会话 schema（version 化，读取时处理空值/损坏/旧版本）----
// v1：匿名触点 {buvid3, buvid4}
// v2：+ login（扫码登录态持久化：cookie 四件套 + 有效期 + 用户档案）
//     任何 cookie 值只进 storage，**绝不进日志**
// SESSION_SCHEMA_VERSION 见文件头
export function normalizeLogin(lg) {
  if (!lg || typeof lg !== 'object') return null;
  const se = typeof lg.SESSDATA === 'string' ? lg.SESSDATA : '';
  if (!se) return null;
  return {
    SESSDATA: se,
    bili_jct: typeof lg.bili_jct === 'string' ? lg.bili_jct : '',
    DedeUserID: typeof lg.DedeUserID === 'string' ? lg.DedeUserID : '',
    DedeUserID__ckMd5: typeof lg['DedeUserID__ckMd5'] === 'string' ? lg['DedeUserID__ckMd5'] : '',
    expiresAt: Number(lg.expiresAt) || 0,
    mid: Number(lg.mid) || 0,
    uname: typeof lg.uname === 'string' ? lg.uname : '',
    level: Number(lg.level) || 0,
    face: typeof lg.face === 'string' ? lg.face : '',
    loggedAt: Number(lg.loggedAt) || 0,
    // APP/Web 登录令牌（用于后续刷新；TV 登录会返回）
    accessToken: typeof lg.accessToken === 'string' ? lg.accessToken : '',
    refreshToken: typeof lg.refreshToken === 'string' ? lg.refreshToken : '',
    tokenExpiresAt: Number(lg.tokenExpiresAt) || 0,
    loginVia: typeof lg.loginVia === 'string' ? lg.loginVia : ''
  };
}

export function normalizeSession(raw) {
  const empty = { version: SESSION_SCHEMA_VERSION, buvid3: '', buvid4: '', updatedAt: 0, login: null };
  if (!raw || typeof raw !== 'object') return empty;
  if (raw.version === 1) {
    // v1 → v2 平移（v1 无登录概念）
    return {
      version: SESSION_SCHEMA_VERSION,
      buvid3: typeof raw.buvid3 === 'string' ? raw.buvid3 : '',
      buvid4: typeof raw.buvid4 === 'string' ? raw.buvid4 : '',
      updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : 0,
      login: null
    };
  }
  if (raw.version !== SESSION_SCHEMA_VERSION) return empty;
  return {
    version: SESSION_SCHEMA_VERSION,
    buvid3: typeof raw.buvid3 === 'string' ? raw.buvid3 : '',
    buvid4: typeof raw.buvid4 === 'string' ? raw.buvid4 : '',
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : 0,
    login: normalizeLogin(raw.login)
  };
}

export async function loadSession() {
  return normalizeSession(await getJson(KEYS.session, null));
}

export function saveSession(session) {
  return setJson(KEYS.session, normalizeSession(session));
}

// ---- 目标稿件设置 ----

export const DEFAULT_TARGET = { bvid: 'BV1ZCeb6NEyM' };

export function normalizeSettings(raw) {
  const empty = {
    version: SETTINGS_SCHEMA_VERSION,
    bvid: DEFAULT_TARGET.bvid
  };
  if (!raw || typeof raw !== 'object') return empty;
  if (raw.version !== SETTINGS_SCHEMA_VERSION) return empty;
  const bvid = typeof raw.bvid === 'string' ? raw.bvid.trim() : '';
  return {
    version: SETTINGS_SCHEMA_VERSION,
    bvid: /^BV[0-9A-Za-z]{10}$/.test(bvid) ? bvid : DEFAULT_TARGET.bvid
  };
}

export async function loadSettings() {
  return normalizeSettings(await getJson(KEYS.settings, null));
}

// ---- 直播设置 + 重定向解析缓存（LIVE_SCHEMA_VERSION 见文件头）----
//   addr         用户填的「入口地址」（可以是固定域名，如 http://live.example.com）
//   resolvedAddr 重定向解析结果（如 http://tunnel.example.net:8080）。外网端口每次打洞都会变，
//                所以只把它当缓存：app 启动时探测它，2s 无响应即重新走入口地址解析（见 services/live.js）
//   bufMs        笔端想握的缓冲时长（服务端据此定 HLS 播放列表窗口长度）
//   res/bv/trans 画质高度 / 视频码率 / 是否转码
//     res **是输出高度**，默认 254 = 笔端视口视频列高度（16:9 源 → 452x254，与屏 1:1）。
//     2026-10-07 真机实测（同码率 700k，笔端 ffmpeg 走 player.c 同款 scale+transpose+rgb32 链）：
//       854x480(480) → 0.83x 跌破实时（画面卡、帧率只有 ~4fps）；640x360(360) → 1.03x 零余量；
//       452x254(254) → 2.3~2.8x。输出尺寸 == 视口尺寸时缩放走恒等快路径被跳过，
//       是唯一"既清晰（1:1 无重采样）又流畅"的档。360/480 仅留作调试。
export const LIVE_LIMITS = {
  bufMinMs: 2000,
  bufMaxMs: 20000,
  bufDefaultMs: 6000,
  RES: [254, 360, 480],
  resDefault: 254
};

// 地址归一：补 scheme、去尾斜杠（用户常直接填 "192.168.1.100:2050"）
export function normalizeLiveAddr(v) {
  let s = typeof v === 'string' ? v.trim() : '';
  if (!s) return '';
  if (!/^https?:\/\//i.test(s)) s = 'http://' + s;
  return s.replace(/\/+$/, '');
}

export function normalizeLive(raw) {
  const empty = {
    version: LIVE_SCHEMA_VERSION,
    addr: '',
    bufMs: LIVE_LIMITS.bufDefaultMs,
    res: LIVE_LIMITS.resDefault,
    bv: '700k',
    trans: 1,
    resolvedAddr: '',
    resolvedAt: 0
  };
  if (!raw || typeof raw !== 'object') return empty;
  const ver = Number(raw.version) || 0;
  // v1→v2 迁移：默认画质 480 → 254（匹配屏幕）。**保留地址/缓冲等用户设置**，
  // 只把画质纠正到流畅档——480 在笔上是 0.83x，必然卡顿。
  if (ver !== 1 && ver !== LIVE_SCHEMA_VERSION) return empty;
  const buf = Math.floor(Number(raw.bufMs) || LIVE_LIMITS.bufDefaultMs);
  const res = ver < 2 ? LIVE_LIMITS.resDefault : Number(raw.res);
  const bvRaw = typeof raw.bv === 'string' ? raw.bv.trim().toLowerCase() : '';
  return {
    version: LIVE_SCHEMA_VERSION,
    addr: normalizeLiveAddr(raw.addr),
    bufMs: Math.max(LIVE_LIMITS.bufMinMs, Math.min(LIVE_LIMITS.bufMaxMs, buf)),
    res: LIVE_LIMITS.RES.indexOf(res) >= 0 ? res : LIVE_LIMITS.resDefault,
    bv: /^\d+[km]?$/.test(bvRaw) ? bvRaw : '700k',
    trans: raw.trans === 0 ? 0 : 1,
    resolvedAddr: normalizeLiveAddr(raw.resolvedAddr),
    resolvedAt: Number(raw.resolvedAt) || 0
  };
}

export async function loadLive() {
  return normalizeLive(await getJson(KEYS.live, null));
}

// 启动载入：仅当读取成功且归一化确实改动了已有内容（schema 迁移）时才回写
export async function loadLiveAndUpgrade() {
  let live = null;
  await updateJson(KEYS.live, (raw) => {
    live = normalizeLive(raw);
    return raw && JSON.stringify(raw) !== JSON.stringify(live) ? live : undefined;
  });
  return live || normalizeLive(null);
}

export function saveLive(live) {
  return setJson(KEYS.live, normalizeLive(live));
}
