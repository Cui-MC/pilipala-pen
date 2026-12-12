// 临时诊断：在主机上用与项目相同的 WBI 算法请求空间 acc/info，区分“签名错误”与“风控”。
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
const TABLE = [
  46, 47, 18, 2, 53, 8, 23, 32, 15, 50, 10, 31, 58, 3, 45, 35,
  27, 43, 5, 49, 33, 9, 42, 19, 29, 28, 14, 39, 12, 38, 41, 13,
  37, 48, 7, 16, 24, 55, 40, 61, 26, 17, 0, 1, 60, 51, 30, 4,
  22, 25, 54, 21, 56, 59, 6, 63, 57, 62, 11, 36, 20, 34, 44, 52
];
const headers = { 'User-Agent': UA, Referer: 'https://www.bilibili.com/', Accept: 'application/json' };

const nav = await (await fetch('https://api.bilibili.com/x/web-interface/nav', { headers })).json();
if (!nav.data || !nav.data.wbi_img) throw new Error('nav 无 wbi_img: ' + JSON.stringify(nav).slice(0, 200));
const keyOf = (u) => u.split('/').pop().split('.')[0];
const img = keyOf(nav.data.wbi_img.img_url);
const sub = keyOf(nav.data.wbi_img.sub_url);
const raw = img + sub;
let mixin = '';
for (const i of TABLE) mixin += raw[i] || '';
mixin = mixin.slice(0, 32);

const crypto = await import('node:crypto');
const md5 = (s) => crypto.createHash('md5').update(s).digest('hex');
const enc = (v) => encodeURIComponent(String(v).replace(/[!'()*]/g, ''));
function sign(params) {
  const all = { ...params, wts: Math.floor(Date.now() / 1000) };
  const q = Object.keys(all).sort().map((k) => enc(k) + '=' + enc(all[k])).join('&');
  return q + '&w_rid=' + md5(q + mixin);
}
const url = 'https://api.bilibili.com/x/space/wbi/acc/info?' + sign({ mid: 2, platform: 'web' });
const res = await (await fetch(url, { headers })).json();
console.log('img=' + img + ' sub=' + sub);
console.log('mixin=' + mixin);
console.log(JSON.stringify(res).slice(0, 300));
