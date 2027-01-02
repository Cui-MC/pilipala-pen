import { API } from './piliplus_api.js';
import { deriveMixinKey, buildSignedQuery } from './wbi.js';
// B 站 API 客户端（笔端直连 api.bilibili.com）。
// 事实来源：bilibili-API-collect；风险码语义与本机网络面见 profiles/youdao-x5.md。
//
// 职责：
//   1. 请求头装配（B 站要求浏览器 UA + Referer 才能过风控；Cookie=buvid3 匿名触点）
//   2. 错误语义归一成四段：transport / http / parse / api（非 2xx 时 body 不可得）
//   3. 风控码翻译成人话
// transport 可注入（get），单测不碰网络。

import { httpGet, httpPostForm, httpGetBinary, httpGetTextNative, tryParseJson } from '../net.js';

export const BILI_API = API.base;
export const DEFAULT_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
export const REFERER = 'https://www.bilibili.com/';
export const DEFAULT_TIMEOUT = 15000;
// nav 取 WBI 密钥的单独超时：响应约 1KB、正常 ~110ms；笔端 DNS 偶发 6s 超时
// → 单趟给 7s（够宽松），配合短退避重试，避免一次抽风就判死。
export const WBI_NAV_TIMEOUT = 7000;
// WBI 密钥缓存时长；匿名指纹获取失败后的重试冷却
export const WBI_CACHE_MS = 600000;
export const BUVID_RETRY_MS = 30000;

export function apiHeaders(cookie) {
  const h = {
    'User-Agent': DEFAULT_UA,
    Referer: REFERER,
    Accept: 'application/json, text/plain, */*'
  };
  if (cookie) h.Cookie = cookie;
  return h;
}

// session(v1/v2 皆可) → Cookie 请求头字符串：
//   匿名触点 buvid3/4 + 扫码登录态（v2 login 存在时）
export function cookieFromSession(session) {
  if (!session) return '';
  const parts = [];
  if (session.buvid3) parts.push('buvid3=' + session.buvid3);
  if (session.buvid4) parts.push('buvid4=' + session.buvid4);
  const lg = session.login;
  if (lg && lg.SESSDATA) {
    if (lg.DedeUserID) parts.push('DedeUserID=' + lg.DedeUserID);
    if (lg['DedeUserID__ckMd5']) parts.push('DedeUserID__ckMd5=' + lg['DedeUserID__ckMd5']);
    parts.push('SESSDATA=' + lg.SESSDATA);
    if (lg.bili_jct) parts.push('bili_jct=' + lg.bili_jct);
  }
  return parts.join('; ');
}

// 风控/业务码 → 人话（探测面板直接显示；未收录的码原样带出）
export function describeBiliCode(code, voucher) {
  let msg = null;
  switch (code) {
    case -101:
      msg = '未登录（匿名可用，属正常）';
      break;
    case -102:
      msg = '账号状态异常(-102)';
      break;
    case -104:
      msg = '硬币不足(-104)';
      break;
    case -352:
      msg = '风控(-352)：签名/UA 被识别异常';
      break;
    case -400:
      msg = '请求错误(-400)：参数或签名不合法';
      break;
    case -403:
      msg = '访问权限不足(-403)';
      break;
    case -404:
      msg = '资源不存在(-404)';
      break;
    case -412:
      msg = '风控(-412)：请求被拦截';
      break;
    case -509:
      msg = '接口限流(-509)';
      break;
    case 62002:
      msg = '稿件不可见(62002)';
      break;
    case 62004:
      msg = '稿件在审核(62004)';
      break;
    case 10003:
      msg = '稿件不存在(10003)';
      break;
    case 34002:
      msg = '不能给自己投币(34002)';
      break;
    case 34003:
      msg = '非法投币数量(34003)';
      break;
    case 34004:
      msg = '投币间隔太短(34004)';
      break;
    case 34005:
      msg = '超过投币上限(34005)';
      break;
    case 65004:
      msg = '取消点赞失败(65004)';
      break;
    case 65006:
      msg = '已经点赞过(65006)';
      break;
    case 11201:
      msg = '已经收藏过(11201)';
      break;
    case 11202:
      msg = '已经取消收藏(11202)';
      break;
    default:
      msg = null;
  }
  const base = msg || 'B站 code=' + code;
  return voucher ? base + '（v_voucher：需验证码）' : base;
}

function fail(stage, extra) {
  const out = { ok: false, stage: stage };
  if (extra) {
    for (const k of Object.keys(extra)) out[k] = extra[k];
  }
  return out;
}

// object → query 串；**字符串原样透传**（已是签名产物，不得二次编码）
export function buildQuery(q) {
  if (q == null) return '';
  if (typeof q === 'string') return q;
  const keys = Object.keys(q);
  return keys
    .map((k) => encodeURIComponent(k) + '=' + encodeURIComponent(String(q[k])))
    .join('&');
}

export function createClient(opts) {
  const o = opts || {};
  const get = o.get || ((url, o2) => httpGet(url, o2));
  const post = o.post || ((url, body, o2) => httpPostForm(url, body, o2));
  const getTextNative = o.getTextNative || httpGetTextNative;
  const now = o.now || (() => Date.now());
  const timeout = o.timeout || DEFAULT_TIMEOUT;
  let headers = o.headers || apiHeaders('');
  // 匿名身份：空间/WBI 接口对无 buvid 的请求会 -352，首次需要时自动申请并缓存
  let cookieStr = '';
  let buvidSel = null;
  let buvidPending = false;
  let buvidFailedAt = null;

  // JSON 响应四段归一化（GET request 与 form POST postForm 共用同一语义）
  function normalizeJson(res, ro, ms) {
    // statusCode=0 且带错误文本：请求没到服务器（DNS/超时等），不是响应内容问题
    if (!res.statusCode && res.errorMessage) {
      return fail('transport', { message: res.errorMessage, ms: ms });
    }
    if (res.statusCode && (res.statusCode < 200 || res.statusCode >= 300)) {
      return fail('http', {
        status: res.statusCode,
        message: res.errorMessage || 'HTTP ' + res.statusCode,
        ms: ms
      });
    }
    const parsed = tryParseJson(res.body);
    if (!parsed || typeof parsed !== 'object') {
      return fail('parse', { message: '响应不是 JSON', ms: ms });
    }
    if (parsed.code !== 0) {
      const voucher = !!(parsed.data && parsed.data.v_voucher);
      const accept = (ro && ro.acceptCodes) || [];
      if (accept.indexOf(parsed.code) >= 0) {
        return { ok: true, code: parsed.code, data: parsed.data || null, httpStatus: res.statusCode, ms: ms };
      }
      return fail('api', {
        code: parsed.code,
        voucher: voucher,
        message: describeBiliCode(parsed.code, voucher),
        ms: ms
      });
    }
    return { ok: true, code: 0, data: parsed.data, httpStatus: res.statusCode, ms: ms };
  }

  async function request(path, query, reqOpts) {
    if(o.canNetwork && !o.canNetwork())return fail('offline',{message:'离线模式禁止联网'});
    const ro = reqOpts || {};
    const qs = query != null && query !== '' ? '?' + buildQuery(query) : '';
    // 绝对地址原样透传（直播域 api.live.bilibili.com 不在主域前缀下）
    const url = /^https?:\/\//i.test(path) ? path + qs : BILI_API + path + qs;
    const t0 = now();
    // ro.get 可注入替代传输（如 native libcurl 文本 GET：指纹敏感接口绕 jsapi.http -352）
    const getter = ro.get || get;
    let res;
    try {
      res = await getter(url, { headers: headers, timeout: ro.timeout || timeout });
    } catch (e) {
      return fail('transport', { message: (e && e.message) || String(e), ms: now() - t0 });
    }
    return normalizeJson(res, ro, now() - t0);
  }

  // form POST（原样 x-www-form-urlencoded body；native httpjson 路径）
  // url 绝对地址；form 为**已签名 body 字符串**（调用方保证与 sign 的顺序/编码一致）
  async function postForm(url, form, reqOpts) {
    if(o.canNetwork && !o.canNetwork())return fail('offline',{message:'离线模式禁止联网'});
    const ro = reqOpts || {};
    if(form && typeof form==='object')form=buildQuery(form);
    const t0 = now();
    let res;
    try {
      res = await post(url, form, { headers: Object.assign({},headers,ro.headers||{}), timeout: ro.timeout || timeout });
    } catch (e) {
      return fail('transport', { message: (e && e.message) || String(e), ms: now() - t0 });
    }
    return normalizeJson(res, ro, now() - t0);
  }

  function setCookie(cookie) {
    cookieStr = cookie || '';
    headers = apiHeaders(cookieStr);
  }

  // nav 的浏览器化请求头（在客户端现有头基础上补齐指纹字段；native 栈需要）
  function navHeaders(base) {
    const h = {};
    const src = base || {};
    for (const k of Object.keys(src)) h[k] = src[k];
    h['Accept-Language'] = 'zh-CN,zh;q=0.9';
    h.Origin = 'https://www.bilibili.com';
    h['Sec-Fetch-Dest'] = 'empty';
    h['Sec-Fetch-Mode'] = 'cors';
    h['Sec-Fetch-Site'] = 'same-site';
    return h;
  }

  function parseWbi(r, via) {
    const wi = r.data && r.data.wbi_img;
    if (!wi || !wi.img_url || !wi.sub_url) {
      return fail('api', { code: r.code, message: 'nav 缺少 wbi_img 字段' });
    }
    const imgKey = keyOf(wi.img_url);
    const subKey = keyOf(wi.sub_url);
    if (!/^[0-9a-f]{32}$/.test(imgKey) || !/^[0-9a-f]{32}$/.test(subKey)) {
      return fail('api', { code: r.code, message: 'wbi_img 不是 32 位 hex' });
    }
    return { ok: true, code: r.code, imgKey: imgKey, subKey: subKey, ms: r.ms, via: via || 'jsapi' };
  }

  // nav：匿名返回 code=-101，但 data.wbi_img 照常携带 —— 用它取 WBI 密钥。
  //
  // 为什么要多趟 + 双栈（2026-10-07 真机根因）：
  //   笔端 `YHttpManager` 会偶发 **DNS 解析超时**（`Resolving timed out after 6000 milliseconds`，
  //   连有道家自己的域名一起偶发）→ 表现为 `load search 首次失败(wbi)`（历史日志反复出现）。
  //   这是链路层的瞬态抽风，**不是** nav 接口本身的问题（压测 40/40 走 jsapi 全成功）。
  //   故：短退避重试 3 趟（jsapi → native → jsapi），外加 native libcurl 栈兜底
  //   （jsapi.http 对指纹敏感接口另有 -352 风险，见 2026-10-04 article/view 实证）。
  //   失败时返回信息量最大的 stage（api/http > parse > transport），供 UI 显示真实原因。
  const WBI_RANK = { api: 0, http: 1, parse: 2, transport: 3 };
  const WBI_ATTEMPTS = [
    { via: 'jsapi', wait: 0 },
    { via: 'native', wait: 500 },
    { via: 'jsapi', wait: 1200 }
  ];

  function navRequest(via, timeout) {
    const ro = { acceptCodes: [-101], timeout: timeout };
    if (via === 'native') {
      ro.get = function (url, o) {
        return getTextNative(url, { headers: navHeaders(o && o.headers), timeout: o && o.timeout });
      };
    }
    return request(API.nav, null, ro);
  }

  // 成功结果缓存 WBI_CACHE_MS；并发调用共享同一趟请求。force=true 跳过缓存（诊断压测用）
  let wbiCache = null;
  let wbiPending = null;
  function fetchWbiKeys(force) {
    if (!force && wbiCache && now() - wbiCache.at < WBI_CACHE_MS) return Promise.resolve(wbiCache.keys);
    if (!wbiPending) {
      wbiPending = loadWbiKeys().then((r) => {
        wbiPending = null;
        if (r.ok) wbiCache = { keys: r, at: now() };
        return r;
      }, (e) => {
        wbiPending = null;
        throw e;
      });
    }
    return wbiPending;
  }

  // 传入 keys 时只丢弃这一份（避免并发失败者把刚换的新密钥又清掉）
  function dropWbiKeys(keys) {
    if (wbiCache && (!keys || wbiCache.keys === keys)) wbiCache = null;
  }

  const keyRejected = (r) => !r.ok && r.stage === 'api' && (r.code === -352 || r.code === -403);

  async function loadWbiKeys() {
    let best = null;
    for (let i = 0; i < WBI_ATTEMPTS.length; i++) {
      const a = WBI_ATTEMPTS[i];
      if (a.wait > 0) await new Promise((r) => setTimeout(r, a.wait));
      const r = await navRequest(a.via, WBI_NAV_TIMEOUT);
      if (r.ok) return parseWbi(r, a.via);
      if (!best || (WBI_RANK[r.stage] != null ? WBI_RANK[r.stage] : 9) < (WBI_RANK[best.stage] != null ? WBI_RANK[best.stage] : 9)) {
        best = r;
      }
      // 服务端已明确应答（-352 除外）时换栈无意义 → 提前收敛；
      // -352 是 UA/指纹风控，libcurl 原生栈指纹不同，值得换栈重试一次。
      if ((r.stage === 'api' && r.code !== -352) || r.stage === 'http') break;
    }
    return best;
  }

  // 匿名触点：x/frontend/finger/spi → data.b_3 / b_4（放进 Cookie buvid3/buvid4）
  async function fetchFinger() {
    const r = await request(API.finger, null, {});
    if (!r.ok) return r;
    const d = r.data || {};
    const b3 = typeof d.b_3 === 'string' ? d.b_3 : '';
    if (!b3) return fail('api', { code: 0, message: 'spi 缺少 b_3' });
    return { ok: true, code: 0, buvid3: b3, buvid4: typeof d.b_4 === 'string' ? d.b_4 : '', ms: r.ms };
  }

  // 确保 Cookie 里有 buvid3/buvid4（匿名触点在风控眼里是“设备身份”）：
  // 空间类接口在无 buvid 时返回 -352(v_voucher)，先补指纹再签名请求。
  // 成功一次后闭包内缓存；页面侧可通过 ensureBuvid() 拿到指纹并持久化。
  async function ensureBuvid() {
    if (/buvid3=/.test((headers.Cookie || ''))) return true;
    if (buvidSel) {
      const extra = 'buvid3=' + buvidSel.b3 + (buvidSel.b4 ? '; buvid4=' + buvidSel.b4 : '');
      cookieStr = cookieStr ? extra + '; ' + cookieStr : extra;
      headers = apiHeaders(cookieStr);
      return true;
    }
    if (buvidPending || (buvidFailedAt !== null && now() - buvidFailedAt < BUVID_RETRY_MS)) return false;
    buvidPending = true;
    const r = await fetchFinger();
    buvidPending = false;
    if (!r.ok || !r.buvid3) {
      buvidFailedAt = now();
      return false;
    }
    buvidSel = { b3: r.buvid3, b4: r.buvid4 || '' };
    const extra = 'buvid3=' + buvidSel.b3 + (buvidSel.b4 ? '; buvid4=' + buvidSel.b4 : '');
    cookieStr = cookieStr ? extra + '; ' + cookieStr : extra;
    headers = apiHeaders(cookieStr);
    return { buvid3: buvidSel.b3, buvid4: buvidSel.b4 };
  }

  // 二进制 GET（protobuf 弹幕 seg.so）：**native httpjson getBinary**（ArrayBuffer 保字节）。
  // jsapi http 实测把 1.2MB body 截成 2 字节 → 弃用；魔数 0x0A 校验在调用方兜残余错误。
  // getBinary 传输可注入（单测 fake；默认走 native）。
  async function getBinary(url, reqOpts) {
    if(o.canNetwork && !o.canNetwork())return fail('offline',{message:'离线模式禁止联网'});
    const ro = reqOpts || {};
    const t0 = now();
    const gb = ro.getBinary || httpGetBinary;
    try {
      const res = await gb(url, { headers: headers, timeout: ro.timeout || timeout, cancelled: ro.cancelled });
      return { ok: true, body: res.body, httpStatus: res.statusCode, ms: now() - t0 };
    } catch (e) {
      const stage = e.stage === 'http' ? 'http' : 'transport';
      return fail(stage, { message: (e && e.message) || String(e), ms: now() - t0 });
    }
  }

  // 文本 GET（字幕 JSON 等 CDN 纯文本）：绝对地址透传，复用当前 headers/cookie
  async function getText(url, reqOpts) {
    if(o.canNetwork && !o.canNetwork())return fail('offline',{message:'离线模式禁止联网'});
    const ro = reqOpts || {};
    const t0 = now();
    const g = ro.get || get;
    let res;
    try {
      res = await g(url, { headers: Object.assign({}, headers, ro.headers || {}), timeout: ro.timeout || timeout });
    } catch (e) {
      return fail('transport', { message: (e && e.message) || String(e), ms: now() - t0 });
    }
    if (!res.statusCode && res.errorMessage) {
      return fail('transport', { message: res.errorMessage, ms: now() - t0 });
    }
    if (res.statusCode && (res.statusCode < 200 || res.statusCode >= 300)) {
      return fail('http', { status: res.statusCode, message: res.errorMessage || 'HTTP ' + res.statusCode, ms: now() - t0 });
    }
    return { ok: true, body: typeof res.body === 'string' ? res.body : '', httpStatus: res.statusCode, ms: now() - t0 };
  }

  async function signedRequest(path, params, options) {
    await ensureBuvid();
    let rejected = null;
    // -352/-403 可能是密钥过期：换新密钥重签，只重试一次
    for (let attempt = 0; attempt < 2; attempt++) {
      const keys = await fetchWbiKeys();
      if (!keys.ok) return rejected || keys;
      const key = deriveMixinKey(keys.imgKey, keys.subKey);
      const r = await request(path, buildSignedQuery(params, key, Math.floor(Date.now()/1000)), options);
      if (!keyRejected(r)) return r;
      dropWbiKeys(keys);
      rejected = r;
    }
    return rejected;
  }
  // 稿件信息：权威 cid + 时长 + 标题 + **显示宽高**（dimension.rotate≠0 时宽高互换，
  // 与 ffmpeg autorotate 转正后的显示方向一致；缺失兑底 16:9）
  async function fetchView(bvid) {
    const r = await signedRequest(API.view, { bvid: bvid });
    if (!r.ok) return r;
    const d = r.data || {};
    const cid = Number(d.cid) || 0;
    if (!(cid > 0)) return fail('api', { code: 0, message: 'view 缺少 cid' });
    const dim = d.dimension || (d.pages && d.pages[0] && d.pages[0].dimension) || {};
    let w = Number(dim.width) || 0;
    let h = Number(dim.height) || 0;
    const rot = Number(dim.rotate) || 0;
    if (rot === 90 || rot === 270) {
      const t = w;
      w = h;
      h = t;
    }
    if (!(w > 0 && h > 0)) {
      w = 640;
      h = 360;
    }
    return {
      ok: true,
      code: 0,
      cid: cid,
      aid: Number(d.aid) || 0,
      title: typeof d.title === 'string' ? d.title : '',
      description: typeof d.desc==='string'?d.desc:'',
      up: (d.owner&&d.owner.name)||'',
      stat: d.stat||{},
      pubdate: Number(d.pubdate) || 0,
      ownerFace: (d.owner && d.owner.face) || '',
      ownerMid: Number(d.owner && d.owner.mid) || 0,
      duration: Number(d.duration) || 0,
      width: w,
      height: h,
      pages: (Array.isArray(d.pages) ? d.pages : []).filter((p) => p && Number(p.cid) > 0).slice(0, 200).map((p, i) => {
        const dim = p.dimension || {};
        const rotate = Number(dim.rotate) || 0;
        const swap = rotate === 90 || rotate === 270;
        return {
          cid: Number(p.cid), page: Number(p.page) || i + 1,
          title: typeof p.part === 'string' ? p.part : '分P ' + (i + 1),
          duration: Math.max(0, Number(p.duration) || 0),
          width: Number(swap ? dim.height : dim.width) || w,
          height: Number(swap ? dim.width : dim.height) || h
        };
      }),
      ms: r.ms
    };
  }

  // 取流：signedQuery 必须是 buildSignedQuery 的产物（字符串原样拼接）
  async function fetchPlayurl(signedQuery) {
    let r = await request(API.playurl, signedQuery, {});
    // 风控时 code=0 但只给 v_voucher、不给任何流 → 按 -352 处理
    const d = r.ok && r.data;
    if (d && d.v_voucher && !d.dash && !d.durl) {
      r = fail('api', { code: -352, voucher: true, message: describeBiliCode(-352, true), ms: r.ms });
    }
    if (keyRejected(r)) dropWbiKeys();
    return r;
  }

  return {
    signedRequest,
    request: request,
    postForm: postForm,
    getBinary: getBinary,
    getText: getText,
    setCookie: setCookie,
    getHeaders: () => headers,
    fetchWbiKeys: fetchWbiKeys,
    fetchFinger: fetchFinger,
    ensureBuvid: ensureBuvid,
    fetchView: fetchView,
    fetchPlayurl: fetchPlayurl
  };
}

function keyOf(url) {
  const m = /([0-9a-f]{32})/.exec(String(url || ''));
  if (m) return m[1];
  const tail = String(url || '').split('/').pop() || '';
  return tail.split('.')[0];
}
