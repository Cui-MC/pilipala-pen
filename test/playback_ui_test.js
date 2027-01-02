// 页面方法回归：使用真实 SFC 脚本与可控播放器，覆盖异步取消和进度提交。
const assert = require('assert');
const fs = require('fs');
const path = require('path');

async function main() {
  const { normalizeLibrary } = await import('../src/services/library.js');
  const { normalizeLive } = await import('../src/services/storage.js');
  const { touchX, draggedRatio } = await import('../src/services/progress.js');
  const script = fs.readFileSync(path.join(__dirname, '../src/pages/index/index.vue'), 'utf8')
    .split('<script>')[1].split('</script>')[0]
    .replace(/import[\s\S]*?from\s*'[^']+';/g, '').replace('export default', 'return');
  let saved = [];
  let pendingSeek;
  let pendingStatus;
  let callbacks = [];
  const deps = {
    normalizeLibrary, normalizeLive, touchX, draggedRatio, SEEK_STEP_MS: 20000,
    homeIcon: '', rankingIcon: '', classIcon: '', relationIcon: '', likeIcon: '', coinIcon: '', collectIcon: '',
    homeInkIcon: '', rankingInkIcon: '', classInkIcon: '', relationInkIcon: '', likeInkIcon: '', coinInkIcon: '', collectInkIcon: '',
    saveHistory: (h) => { saved.push(JSON.parse(JSON.stringify(h))); },
    patchLocalHistory: (bvid, patch) => { saved.push({ items: [Object.assign({ bvid }, patch)] }); },
    saveLibrary: () => Promise.resolve(), logWarn: () => {},
    seekBy: () => new Promise((resolve) => { pendingSeek = resolve; }),
    readStatus: () => new Promise((resolve) => { pendingStatus = resolve; }),
    setInterval: (cb) => { callbacks.push(cb); return callbacks.length; },
    clearInterval: () => {},
    fetchFavoriteStates: async () => ({ ok: true, items: [{ id: 2, title: '测试夹', selected: false }] }),
    changeFavorite: async () => ({ ok: true }),
    player: { pauseRender: async () => ({}), resumeRender: async () => ({}), setVolume: async (v) => ({ ok: true, volume: v }), setZoom: async (v) => ({ ok: true, zoom: v }) }
  };
  const component = new Function(...Object.keys(deps), script)(...Object.values(deps));
  const page = Object.assign(component.data(), component.methods, { gen: 1, _intervals: new Set(), makeCtx: () => ({}) });
  page.play = { state: 'playing', session: { bvid: 'BV1234567890', cid: 22, durationMs: 60000, outWidth: 254 }, positionMs: 17000 };
  page.history = [{ bvid: 'BV1234567890', cid: 11, positionMs: 0 }];
  page.checkpointPlayback();
  assert.strictEqual(saved[0].items[0].cid, 22);
  assert.strictEqual(saved[0].items[0].positionMs, 17000);
  page.library.privateHistory = true;
  page.checkpointPlayback();
  assert.strictEqual(saved.length, 1, '隐私模式不能写入进度');
  page.library.privateHistory = false;
  page.play.state = 'ended';
  page.checkpointPlayback();
  assert.strictEqual(saved[1].items[0].positionMs, 0, '播完后下次从头播');
  page.play.state = 'playing';

  const firstSeek = page.onSeek(10);
  assert.strictEqual(page.seekBusy, true);
  await page.onSeek(20);
  pendingSeek({ ok: true, positionMs: 27000 });
  await firstSeek;
  assert.strictEqual(page.seekBusy, false);
  assert.strictEqual(page.play.positionMs, 27000);

  const staleSeek = page.onSeek(10);
  page.gen++;
  pendingSeek({ ok: true, positionMs: 37000 });
  await staleSeek;
  assert.strictEqual(page.play.positionMs, 27000, '旧会话定位回调不得覆盖新会话');
  page.seekBusy = false;

  let seeks = [];
  page.seekRatio = async (ratio) => { seeks.push(ratio); };
  page.onProgressStart({ touches: [{ clientX: 10 }] }, 9);
  page.onProgressMove({ touches: [{ clientX: 80 }] });
  assert.strictEqual(seeks.length, 0, '拖动预览期间不重启解码');
  await page.onProgressEnd();
  await page.onProgressClick(19);
  assert.strictEqual(seeks.length, 1, '触摸结束后的 click 不能重复 seek');
  assert.strictEqual(seeks[0], 0.975);

  page.library.volume = 60;
  await page.onVolumeMute();
  assert.strictEqual(page.library.volume, 0);
  await page.onVolumeMute();
  assert.strictEqual(page.library.volume, 60);
  await page.onZoomCycle();
  assert.strictEqual(page.library.zoom, 125);

  page.startPoll(page.gen);
  callbacks[0]();
  const read = pendingStatus;
  callbacks[0]();
  assert.strictEqual(pendingStatus, read, '状态请求必须串行');
  page.gen++;
  let stopped = false;
  page.stopPoll = () => { stopped = true; };
  read({ ok: true, state: 'playing', positionMs: 40000, frames: 99 });
  await new Promise((r) => setTimeout(r, 0));
  assert.strictEqual(page.play.positionMs, 27000);
  assert.strictEqual(stopped, false, '过期轮询不能停止新会话定时器');

  page.netMode = 'account';
  page.profile = { mid: 42 };
  page.session = { login: { mid: 42, bili_jct: 'a'.repeat(32) } };
  page.play.session.aid = 123;
  await page.onFavoriteVideo();
  assert.strictEqual(page.favoritePicker, true, '播放页收藏应打开选择器');
  assert.strictEqual(page.favoriteReturnTo, 'playback');
  await page.onChangeFavorite(page.favoriteChoices[0]);
  assert.strictEqual(page.chaptersOpen, false, '播放页收藏成功应返回播放');
  assert.strictEqual(page.favoritePicker, false);
  assert.match(page.socialNote, /已收藏/);
  page.chaptersOpen = true;
  await page.openFavoritePicker();
  page.backFavoritePicker();
  assert.strictEqual(page.chaptersOpen, true, '从工具进入时应返回播放工具');
  assert.strictEqual(page.favoritePicker, false);
  console.log('Playback UI: progress, privacy, seek, controls, poll and favorite navigation passed');
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
