// Audited against PiliPlus cab0114a21ce7fad5b90b9a4d788d35d313d25f9.
// These are Bilibili's endpoints used by PiliPlus, not a separate PiliPlus server.
export const API = {
  base: 'https://api.bilibili.com', passport: 'https://passport.bilibili.com',
  recommend: '/x/web-interface/wbi/index/top/feed/rcmd', popular: '/x/web-interface/popular',
  view: '/x/web-interface/wbi/view', playurl: '/x/player/wbi/playurl',
  search: '/x/web-interface/wbi/search/type', nav: '/x/web-interface/nav',
  finger: '/x/frontend/finger/spi', article: '/x/article/view',
  replies: '/x/v2/reply', subReplies: '/x/v2/reply/reply', addReply: '/x/v2/reply/add',
  qrGenerate: '/x/passport-tv-login/qrcode/auth_code', qrPoll: '/x/passport-tv-login/qrcode/poll',
  cookieInfo: '/x/passport-login/web/cookie/info',
  favFolders: '/x/v3/fav/folder/created/list-all', favVideos: '/x/v3/fav/resource/list', related: '/x/web-interface/archive/related',
  triple: '/x/web-interface/archive/like/triple',
  like: '/x/web-interface/archive/like', coin: '/x/web-interface/coin/add',
  spaceInfo: '/x/space/wbi/acc/info', spaceArc: '/x/space/wbi/arc/search',
  spaceDynamic: '/x/polymer/web-dynamic/v1/feed/space',
  history: '/x/web-interface/history/cursor', heartbeat: '/x/click-interface/web/heartbeat',
  historyReport: '/x/v2/history/report',
  later: '/x/v2/history/toview/web', laterAdd: '/x/v2/history/toview/add', laterDelete: '/x/v2/history/toview/v2/dels'
};
export const APP_KEY = 'dfca71928277209b';
export const APP_SEC = 'b5475a8825547a4fc26c7d518eaaa02e';
export const APP_UA = 'Mozilla/5.0 BiliDroid/2.0.1 (bbcallen@gmail.com) os/android model/android_hd mobi_app/android_hd build/2001100 channel/master innerVer/2001100 osVer/15 network/2';
